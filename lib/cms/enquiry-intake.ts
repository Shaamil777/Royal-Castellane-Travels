import "server-only";

import { isEnquiryDate, type EnquirySource } from "../enquiry";
import { object, uuid } from "./content-validation";
import { checkDurableRateLimit, extractTrustedClientIp } from "./durable-security";
import { privateJson, sameOrigin } from "./request-security";

const maxBodyBytes = 8192;
const fields = ["name", "phone", "email", "destination", "travelDate", "travellers", "message", "source", "website", "requestId"];
const singleLine = (input: string) => input.normalize("NFC").trim().replace(/\s+/gu, " ");
const invalidControls = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;

type Intake = {
  requestId: string;
  name: string;
  phone: string;
  email: string | null;
  destination: string | null;
  travelDate: string | null;
  travellers: number | null;
  message: string | null;
  source: EnquirySource;
};
export type EnquiryIntake = Intake;
type SubmitResult = "accepted" | "limited" | "conflict" | "invalid" | "unavailable";

function normalize(value: unknown): EnquiryIntake | null {
  if (!object(value) || Object.keys(value).some((key) => !fields.includes(key)) ||
      Object.values(value).some((field) => typeof field !== "string" || invalidControls.test(field))) return null;
  const get = (key: string) => typeof value[key] === "string" ? value[key].trim() : "";
  const name = singleLine(get("name"));
  const phone = get("phone");
  const email = get("email");
  const destination = singleLine(get("destination"));
  const travelDate = get("travelDate");
  const travellers = get("travellers");
  const message = get("message").normalize("NFC").replace(/\r\n?/g, "\n");
  const source = get("source");
  const requestId = get("requestId").toLowerCase();
  if (get("website") || !uuid(requestId) || !name || name.length > 100 || destination.length > 120 ||
      !/^[+\d][\d\s().-]*$/.test(phone) || message.length > 1000 ||
      (email && (email.length > 120 || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/.test(email))) ||
      (travelDate && !isEnquiryDate(travelDate)) ||
      (travellers && (!/^[0-9]{1,2}$/.test(travellers) || Number(travellers) < 1 || Number(travellers) > 50)) ||
      (source !== "contact" && source !== "homepage-booking")) return null;

  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return {
    name, requestId, phone: (phone.startsWith("+") ? "+" : "") + digits, email: email || null,
    destination: destination || null, travelDate: travelDate || null, travellers: travellers ? Number(travellers) : null,
    message: message || null, source,
  };
}

async function readBody(request: Request): Promise<{ body: unknown } | { error: 400 | 413 }> {
  const advertised = request.headers.get("content-length");
  if (advertised !== null && Number(advertised) > maxBodyBytes) return { error: 413 };
  if (!request.body) return { error: 400 };
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let payload = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) {
        void reader.cancel().catch(() => {});
        return { error: 413 };
      }
      payload += decoder.decode(value, { stream: true });
    }
    return { body: JSON.parse(payload + decoder.decode()) };
  } catch {
    return { error: 400 };
  } finally {
    reader.releaseLock();
  }
}

export function createEnquiryLimiter(now = Date.now) {
  let started = 0;
  let total = 0;
  const addresses = new Map<string, number>();
  return (address: string | null) => {
    const time = now();
    if (time - started >= 60_000) {
      started = time;
      total = 0;
      addresses.clear();
    }
    const count = address ? addresses.get(address) ?? 0 : 0;
    if (total >= 180 || count >= 12) return false;
    total++;
    if (address) addresses.set(address, count + 1);
    return true;
  };
}

const limited = (seconds: number) => Response.json({ error: "Try again later" }, {
  status: 429, headers: { "Cache-Control": "private, no-store", "Retry-After": String(seconds) },
});

export async function receiveEnquiry(
  request: Request,
  { origin, submit, allow, trustVercel = false }: {
    origin: string | null;
    submit: (input: EnquiryIntake) => Promise<SubmitResult>;
    allow?: (address: string | null) => boolean | Promise<boolean>;
    trustVercel?: boolean;
  },
) {
  if (!origin) return privateJson({ error: "Service unavailable" }, 503);
  if (!sameOrigin(request, origin)) return privateJson({ error: "Forbidden" }, 403);
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    return privateJson({ error: "Unsupported request" }, 415);
  }
  const address = extractTrustedClientIp(request, trustVercel);
  if (allow) {
    if (!(await allow(address))) return limited(60);
  } else {
    const globalDecision = await checkDurableRateLimit("enquiry_global", "all", 60, 180);
    if (!globalDecision.allowed) {
      return globalDecision.unavailable
        ? privateJson({ error: "Service unavailable" }, 503)
        : limited(globalDecision.retryAfterSeconds);
    }
    if (address) {
      const ipDecision = await checkDurableRateLimit("enquiry_ip", address, 60, 12);
      if (!ipDecision.allowed) {
        return ipDecision.unavailable
          ? privateJson({ error: "Service unavailable" }, 503)
          : limited(ipDecision.retryAfterSeconds);
      }
    }
  }

  const result = await readBody(request);
  if ("error" in result) return privateJson({ error: "Invalid request" }, result.error);
  // The RPC checks for an existing request before rejecting past dates on new ones.
  const input = normalize(result.body);
  if (!input) return privateJson({ error: "Invalid enquiry" }, 400);

  try {
    switch (await submit(input)) {
      case "accepted": return privateJson({ ok: true }, 201);
      case "limited": return limited(3600);
      case "conflict": return privateJson({ error: "Enquiry changed. Please resubmit." }, 409);
      case "invalid": return privateJson({ error: "Invalid enquiry" }, 400);
      default: return privateJson({ error: "Service unavailable" }, 503);
    }
  } catch {
    return privateJson({ error: "Service unavailable" }, 503);
  }
}
