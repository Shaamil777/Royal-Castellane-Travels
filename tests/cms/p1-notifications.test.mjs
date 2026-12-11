import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL("../../" + specifier.slice(2) + ".ts", import.meta.url).href, context);
    }
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (source.protocol === "file:" && existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { normalizeWhatsAppNumber, buildWhatsAppUrl } = await import("../../lib/cms/whatsapp.ts");
const { createStaffEmailProvider, processEmailOutbox } = await import("../../lib/cms/notifications.ts");
const { handleNotificationsAction, handleNotificationsUnreadCount } = await import("../../lib/cms/notifications-http.ts");
const { manageEnquiry } = await import("../../lib/cms/enquiry-admin-http.ts");

const ORIGIN = "https://cms.example.test";
const SUPABASE_URL = "https://supabase.example.test";
const SERVICE_KEY = "sb_secret_p1_test_fixture_key_12345";
const ACTOR_ID = "10000000-0000-4000-8000-000000000002";

function makeAuth(role = "editor", aal = "aal2") {
  return {
    async identify() {
      return { id: ACTOR_ID, email: `${role}@example.test`, aal, hasPassword: true };
    },
    async findProfile() {
      return { id: ACTOR_ID, display_name: role, role, is_active: true };
    },
  };
}

test("WhatsApp normalization handles Indian 10-digit, 0-prefixed, +91, 0091, international, and invalid numbers", () => {
  assert.equal(normalizeWhatsAppNumber("9876543210"), "919876543210");
  assert.equal(normalizeWhatsAppNumber("09876543210"), "919876543210");
  assert.equal(normalizeWhatsAppNumber("+91 79941 86444"), "917994186444");
  assert.equal(normalizeWhatsAppNumber("0091-79941-86444"), "917994186444");
  assert.equal(normalizeWhatsAppNumber("+44 7700 900077"), "447700900077");
  assert.equal(normalizeWhatsAppNumber("123"), null);
  assert.equal(normalizeWhatsAppNumber("not-a-number"), null);
  assert.equal(normalizeWhatsAppNumber(null), null);

  assert.equal(
    buildWhatsAppUrl("9876543210", "Hello!"),
    "https://wa.me/919876543210?text=Hello!",
  );
  assert.equal(buildWhatsAppUrl("9876543210"), "https://wa.me/919876543210");
  assert.equal(buildWhatsAppUrl("invalid"), null);
});

test("processEmailOutbox sends PII-free alerts via Resend with Idempotency-Key and handles retries/failures", async () => {
  const baseEnv = {
    CMS_ORIGIN: ORIGIN,
    CMS_SUPABASE_URL: SUPABASE_URL,
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_p1_test",
    CMS_ADMIN_SERVICE_KEY: SERVICE_KEY,
    CMS_NOTIFICATION_EMAIL_PROVIDER: "resend",
    CMS_RESEND_API_KEY: "re_test_key_123",
    CMS_NOTIFICATION_FROM_EMAIL: "alerts@royalcastellane.test",
    CMS_NOTIFICATION_TO_EMAILS: "staff@royalcastellane.test",
  };

  const outboxId = randomUUID();
  const enquiryId = randomUUID();
  const completions = [];
  let resendHeaders = null;
  let resendPayload = null;

  const mockFetcher = async (url, init) => {
    const target = String(url);
    if (target.endsWith("/rest/v1/rpc/cms_email_outbox_claim")) {
      return Response.json([
        {
          id: outboxId,
          idempotency_key: `enquiry:${enquiryId}`,
          event_type: "enquiry_received",
          enquiry_id: enquiryId,
          reference_code: "ENQ-1234ABCD",
          source: "contact",
          attempts: 1,
          max_attempts: 5,
          created_at: "2026-12-08T00:00:00Z",
        },
      ]);
    }
    if (target.endsWith("/rest/v1/rpc/cms_email_outbox_complete")) {
      completions.push(JSON.parse(String(init.body)));
      return Response.json({ ok: true });
    }
    if (target === "https://api.resend.com/emails") {
      resendHeaders = init.headers;
      resendPayload = JSON.parse(String(init.body));
      return Response.json({ id: "msg_123" });
    }
    return new Response("unexpected", { status: 500 });
  };

  const res = await processEmailOutbox({ env: baseEnv, fetcher: mockFetcher });
  assert.deepEqual(res, { claimed: 1, sent: 1, failed: 0 });
  assert.equal(resendHeaders["Idempotency-Key"], `enquiry:${enquiryId}`);
  assert.match(resendPayload.subject, /ENQ-1234ABCD/);
  assert.ok(!resendPayload.text.includes("9876543210"));
  assert.equal(completions[0].p_status, "sent");
  assert.equal(completions[0].p_provider_message_id, "msg_123");

  // Unconfigured provider marks failed safely without throwing
  assert.equal(createStaffEmailProvider({}), null);
  const failCompletions = [];
  const failRes = await processEmailOutbox({
    env: { ...baseEnv, CMS_RESEND_API_KEY: undefined },
    fetcher: async (url, init) => {
      if (String(url).endsWith("/cms_email_outbox_claim")) {
        return Response.json([
          {
            id: outboxId,
            idempotency_key: `enquiry:${enquiryId}`,
            event_type: "enquiry_received",
            enquiry_id: enquiryId,
            reference_code: "ENQ-1234ABCD",
            source: "contact",
            attempts: 1,
            max_attempts: 5,
            created_at: "2026-12-08T00:00:00Z",
          },
        ]);
      }
      failCompletions.push(JSON.parse(String(init.body)));
      return Response.json({ ok: true });
    },
  });
  assert.deepEqual(failRes, { claimed: 1, sent: 0, failed: 1 });
  assert.equal(failCompletions[0].p_status, "failed");
  assert.equal(failCompletions[0].p_error, "provider_unconfigured");
});

test("handleNotificationsAction enforces role authorization, supports mark_read, and rejects removed retry_outbox", async () => {
  const notifId = randomUUID();
  let marked = null;
  const enquiries = {
    async markNotificationRead(id, read) {
      marked = { id, read };
    },
  };

  const makePost = (body) =>
    new Request(`${ORIGIN}/api/admin/notifications`, {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body).toString(),
    });

  // Viewer denied
  const viewerRes = await handleNotificationsAction(makePost({ action: "mark_all_read" }), {
    origin: ORIGIN,
    auth: makeAuth("viewer", "aal1"),
    enquiries,
  });
  assert.equal(viewerRes.status, 403);

  // Editor marks one notification read
  const readRes = await handleNotificationsAction(
    makePost({ action: "mark_read", notificationId: notifId }),
    { origin: ORIGIN, auth: makeAuth("editor", "aal2"), enquiries },
  );
  assert.equal(readRes.status, 303);
  assert.deepEqual(marked, { id: notifId, read: true });

  // Removed email outbox retry action is rejected as invalid
  const retryRes = await handleNotificationsAction(makePost({ action: "retry_outbox" }), {
    origin: ORIGIN,
    auth: makeAuth("editor", "aal2"),
    enquiries,
  });
  assert.equal(retryRes.status, 303);
  assert.match(retryRes.headers.get("location") ?? "", /\?error=invalid$/);
});

test("handleNotificationsUnreadCount enforces enquiries:read permission and returns non-negative counts", async () => {
  const enquiries = {
    async unreadCount() {
      return { unreadEnquiries: 3, unreadNotifications: 2 };
    },
  };

  const viewerRes = await handleNotificationsUnreadCount({
    auth: makeAuth("viewer", "aal1"),
    enquiries,
  });
  assert.equal(viewerRes.status, 403);

  const adminRes = await handleNotificationsUnreadCount({
    auth: makeAuth("super_admin", "aal1"),
    enquiries,
  });
  assert.equal(adminRes.status, 200);
  assert.equal(adminRes.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await adminRes.json(), { unreadEnquiries: 3, unreadNotifications: 2 });
});

test("manageEnquiry supports explicit read/unread toggling without altering enquiry status", async () => {
  const id = randomUUID();
  let readArgs = null;
  const res = await manageEnquiry(
    new Request(`${ORIGIN}/api/admin/enquiries/${id}`, {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ operation: "unread" }).toString(),
    }),
    id,
    {
      origin: ORIGIN,
      enquiries: {
        async markRead(targetId, read) {
          readArgs = { targetId, read };
        },
      },
    },
  );
  assert.equal(res.status, 303);
  assert.match(res.headers.get("location") ?? "", /\?saved=unread$/);
  assert.deepEqual(readArgs, { targetId: id, read: false });
});
