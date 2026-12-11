import "server-only";

import { readOrigin } from "./auth/supabase";
import { callServiceRpc, type DurableSecurityDeps } from "./durable-security";

export type StaffEnquiryAlert = {
  idempotencyKey: string;
  referenceCode: string;
  source: string;
  receivedAt: string;
  adminUrl: string;
};

export type EmailSendResult =
  | { ok: true; messageId?: string }
  | { ok: false; error: string };

export interface StaffEmailProvider {
  sendStaffAlert(alert: StaffEnquiryAlert): Promise<EmailSendResult>;
}

export type OutboxItem = {
  id: string;
  idempotency_key: string;
  event_type: string;
  enquiry_id: string;
  reference_code: string;
  source: string;
  attempts: number;
  max_attempts: number;
  created_at: string;
};

function sanitizeOutboxError(raw: unknown): string {
  const msg = typeof raw === "string" ? raw : "delivery_failed";
  return msg.replace(/[\r\n\t\x00-\x1f\x7f]/g, " ").trim().slice(0, 240) || "delivery_failed";
}

export function createStaffEmailProvider(
  env: NodeJS.ProcessEnv = process.env,
  fetcher: typeof fetch = fetch,
): StaffEmailProvider | null {
  const provider = env.CMS_NOTIFICATION_EMAIL_PROVIDER?.trim().toLowerCase();
  const apiKey = env.CMS_RESEND_API_KEY?.trim();
  const from = env.CMS_NOTIFICATION_FROM_EMAIL?.trim();
  const toRaw = env.CMS_NOTIFICATION_TO_EMAILS?.trim();

  if (provider !== "resend" || !apiKey || !from || !toRaw) return null;
  const to = toRaw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
  if (to.length === 0) return null;

  return {
    async sendStaffAlert(alert) {
      const sourceLabel = alert.source === "homepage-booking" ? "Homepage booking" : "Contact form";
      const subject = `New enquiry ${alert.referenceCode} (${sourceLabel})`;
      const text = [
        `A new customer enquiry (${alert.referenceCode}) was received via ${sourceLabel}.`,
        `Received at: ${alert.receivedAt}`,
        `Review safely in the CMS (MFA required): ${alert.adminUrl}`,
        "",
        "Note: Customer details are encrypted and intentionally omitted from email alerts.",
      ].join("\n");

      try {
        const res = await fetcher("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": alert.idempotencyKey,
          },
          body: JSON.stringify({ from, to, subject, text }),
          cache: "no-store",
          signal: AbortSignal.timeout(8_000),
          redirect: "error",
        });
        if (!res.ok) {
          return { ok: false, error: sanitizeOutboxError(`provider_http_${res.status}`) };
        }
        const data = (await res.json().catch(() => null)) as { id?: unknown } | null;
        return {
          ok: true,
          messageId: typeof data?.id === "string" ? data.id.slice(0, 160) : undefined,
        };
      } catch {
        return { ok: false, error: "provider_network_error" };
      }
    },
  };
}

export async function processEmailOutbox(
  deps: DurableSecurityDeps & {
    provider?: StaffEmailProvider | null;
    limit?: number;
  } = {},
): Promise<{ claimed: number; sent: number; failed: number }> {
  const env = deps.env ?? process.env;
  const fetcher = deps.fetcher ?? fetch;
  const provider = deps.provider !== undefined ? deps.provider : createStaffEmailProvider(env, fetcher);
  const origin = readOrigin(env.CMS_ORIGIN) ?? "";

  const claimRes = await callServiceRpc(
    "cms_email_outbox_claim",
    { p_limit: deps.limit ?? 10 },
    { env, fetcher },
  );
  if (!claimRes.ok || !Array.isArray(claimRes.data)) {
    return { claimed: 0, sent: 0, failed: 0 };
  }

  const items = claimRes.data as OutboxItem[];
  let sent = 0;
  let failed = 0;

  for (const item of items) {
    if (!provider) {
      await callServiceRpc(
        "cms_email_outbox_complete",
        {
          p_id: item.id,
          p_status: "failed",
          p_error: "provider_unconfigured",
        },
        { env, fetcher },
      );
      failed += 1;
      continue;
    }

    const adminUrl = origin
      ? `${origin}/admin/enquiries/${item.enquiry_id}`
      : `/admin/enquiries/${item.enquiry_id}`;

    const result = await provider.sendStaffAlert({
      idempotencyKey: item.idempotency_key,
      referenceCode: item.reference_code,
      source: item.source,
      receivedAt: item.created_at,
      adminUrl,
    });

    if (result.ok) {
      await callServiceRpc(
        "cms_email_outbox_complete",
        {
          p_id: item.id,
          p_status: "sent",
          p_provider_message_id: result.messageId ?? null,
        },
        { env, fetcher },
      );
      sent += 1;
    } else {
      await callServiceRpc(
        "cms_email_outbox_complete",
        {
          p_id: item.id,
          p_status: "failed",
          p_error: sanitizeOutboxError(result.error),
        },
        { env, fetcher },
      );
      failed += 1;
    }
  }

  return { claimed: items.length, sent, failed };
}
