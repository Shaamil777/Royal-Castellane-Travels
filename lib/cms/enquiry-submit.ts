import "server-only";

import { randomUUID } from "node:crypto";
import { readOrigin, readTrustedSupabaseOrigin } from "./auth/supabase";
import {
  computeEnquiryHmacs,
  encryptJson,
  enquiryPiiAad,
  type EnquiryPiiPayload,
} from "./enquiry-crypto";
import type { EnquiryIntake } from "./enquiry-intake";

export function publicEnquiryOrigin() {
  return readOrigin(process.env.CMS_ENQUIRY_ORIGIN ?? process.env.CMS_ORIGIN);
}

export async function submitEnquiryToDatabase(input: EnquiryIntake) {
  const trustedOrigin = readTrustedSupabaseOrigin();
  const key = process.env.CMS_ENQUIRY_SERVICE_KEY;
  if (!trustedOrigin || !key || key.trim() !== key || !/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) {
    return "unavailable";
  }

  const enquiryId = randomUUID();
  let body: string;
  try {
    const piiPayload: EnquiryPiiPayload = {
      name: input.name,
      phone: input.phone,
      email: input.email,
      destination: input.destination,
      travel_date: input.travelDate,
      travellers: input.travellers,
      message: input.message,
    };
    const piiEnvelope = encryptJson(piiPayload, enquiryPiiAad(enquiryId));
    const hmacs = computeEnquiryHmacs(input);
    body = JSON.stringify({
      p_id: enquiryId,
      p_request_id: input.requestId,
      p_pii_ciphertext: piiEnvelope,
      p_pii_key_id: piiEnvelope.kid,
      p_fingerprint_hmac: hmacs.fingerprintHmac,
      p_phone_hmac: hmacs.phoneHmac,
      p_email_hmac: hmacs.emailHmac,
      p_hmac_key_id: hmacs.hmacKeyId,
      p_source: input.source,
    });
  } catch {
    return "unavailable";
  }

  const response = await fetch(new URL("/rest/v1/rpc/cms_enquiry_submit_v2", trustedOrigin), {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
  });
  if (response.redirected || (response.status >= 300 && response.status < 400)) return "unavailable";
  const result: unknown = await response.json();
  if (!response.ok) {
    const code = result && typeof result === "object" && "code" in result ? result.code : null;
    if (code === "23505") return "conflict";
    if (typeof code === "string" && ["22003", "22007", "22008", "22023", "23514"].includes(code)) return "invalid";
    return "unavailable";
  }
  return result === "accepted" || result === "limited" ? result : "unavailable";
}
