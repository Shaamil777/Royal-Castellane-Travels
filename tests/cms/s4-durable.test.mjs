import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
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

const {
  checkDurableRateLimit,
  deriveRateLimitKeyHash,
  extractTrustedClientIp,
  normalizeClientIp,
  recordStructuredSecurityAudit,
  sealPkceGrantSession,
  unsealPkceGrantSession,
} = await import("../../lib/cms/durable-security.ts");
const { createRecoveryFlow } = await import("../../lib/cms/recovery.ts");
const { receiveEnquiry } = await import("../../lib/cms/enquiry-intake.ts");

const testOrigin = "https://cms.example.test";
const testSupabaseUrl = "https://supabase.example.test";
const testServiceKey = "sb_secret_s4_test_fixture_key_12345";
const testHmacSecret = "s4-test-hmac-secret-at-least-32-chars!!";

function makeTestEnv(overrides = {}) {
  return {
    ...process.env,
    CMS_ORIGIN: testOrigin,
    CMS_SUPABASE_URL: testSupabaseUrl,
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_s4_test_fixture",
    CMS_ADMIN_SERVICE_KEY: testServiceKey,
    CMS_ENQUIRY_SERVICE_KEY: testServiceKey,
    CMS_RATE_LIMIT_HMAC_SECRET: testHmacSecret,
    ...overrides,
  };
}

function cookieJar() {
  const values = new Map();
  return {
    get: (name) => (values.has(name) ? { value: values.get(name) } : undefined),
    getAll: () => [...values].map(([name, value]) => ({ name, value })),
    apply(response) {
      for (const header of response.headers.getSetCookie()) {
        const [pair, ...attrs] = header.split("; ");
        const eq = pair.indexOf("=");
        const name = pair.slice(0, eq);
        const value = pair.slice(eq + 1);
        if (attrs.includes("Max-Age=0")) values.delete(name);
        else values.set(name, value);
      }
    },
  };
}

test("normalizeClientIp and extractTrustedClientIp resist header spoofing", () => {
  assert.equal(normalizeClientIp("203.0.113.9, 10.0.0.1"), "203.0.113.9");
  assert.equal(normalizeClientIp("::ffff:198.51.100.42"), "198.51.100.42");
  assert.equal(normalizeClientIp("[2001:0DB8::1]"), "2001:0db8::1");
  assert.equal(normalizeClientIp("not-an-ip"), null);

  const spoofedReq = new Request(`${testOrigin}/api/enquiries`, {
    method: "POST",
    headers: {
      "x-forwarded-for": "198.51.100.99",
      "x-real-ip": "198.51.100.88",
      "x-vercel-forwarded-for": "203.0.113.77, 10.0.0.2",
    },
  });
  assert.equal(extractTrustedClientIp(spoofedReq, false), null);
  assert.equal(extractTrustedClientIp(spoofedReq, true), "203.0.113.77");

  const xffOnlyReq = new Request(`${testOrigin}/api/enquiries`, {
    method: "POST",
    headers: { "x-forwarded-for": "198.51.100.99" },
  });
  assert.equal(extractTrustedClientIp(xffOnlyReq, true), null);
});

test("deriveRateLimitKeyHash uses keyed HMAC and never leaks raw identifiers", () => {
  const env = makeTestEnv();
  const ipHash = deriveRateLimitKeyHash("enquiry_ip", "203.0.113.77", env);
  const emailHash = deriveRateLimitKeyHash("login_account", "admin@example.test", env);
  assert.match(ipHash ?? "", /^[0-9a-f]{64}$/);
  assert.match(emailHash ?? "", /^[0-9a-f]{64}$/);
  assert.notEqual(ipHash, createHash("sha256").update("203.0.113.77").digest("hex"));
  assert.notEqual(emailHash, deriveRateLimitKeyHash("recovery_request", "admin@example.test", env));
  // R1: Removing CMS_RATE_LIMIT_HMAC_SECRET must fail closed even when MFA/service secrets are present
  const withoutRateLimitSecret = {
    ...env,
    CMS_RATE_LIMIT_HMAC_SECRET: undefined,
    CMS_MFA_RECOVERY_SECRET: "unrelated-mfa-secret-at-least-32-chars!!",
  };
  assert.equal(deriveRateLimitKeyHash("enquiry_ip", "203.0.113.77", withoutRateLimitSecret), null);
  assert.equal(sealPkceGrantSession("11111111-1111-4111-8111-111111111111", { ok: true }, withoutRateLimitSecret), null);
});

test("checkDurableRateLimit fails closed on unavailable DB or malformed RPC responses", async () => {
  const env = makeTestEnv();

  const networkFail = await checkDurableRateLimit("login_account", "admin@example.test", 300, 8, {
    env,
    fetcher: async () => {
      throw new Error("ECONNREFUSED");
    },
  });
  assert.deepEqual(networkFail, { allowed: false, retryAfterSeconds: 60, unavailable: true });

  const http500 = await checkDurableRateLimit("login_account", "admin@example.test", 300, 8, {
    env,
    fetcher: async () => Response.json({ error: "db down" }, { status: 500 }),
  });
  assert.deepEqual(http500, { allowed: false, retryAfterSeconds: 60, unavailable: true });

  const denied = await checkDurableRateLimit("login_account", "admin@example.test", 300, 8, {
    env,
    fetcher: async (_url, init) => {
      const args = JSON.parse(String(init.body));
      assert.equal(args.p_scope, "login_account");
      assert.match(args.p_key_hash, /^[0-9a-f]{64}$/);
      return Response.json({ allowed: false, hits: 9, retry_after_seconds: 120 });
    },
  });
  assert.deepEqual(denied, { allowed: false, retryAfterSeconds: 120 });

  const allowed = await checkDurableRateLimit("login_account", "admin@example.test", 300, 8, {
    env,
    fetcher: async () => Response.json({ allowed: true, hits: 3, retry_after_seconds: 250 }),
  });
  assert.deepEqual(allowed, { allowed: true, hits: 3, retryAfterSeconds: 250 });
});

test("receiveEnquiry fails closed (503) when durable rate limit backend is unavailable", async (t) => {
  const vars = {
    CMS_ORIGIN: testOrigin,
    CMS_SUPABASE_URL: testSupabaseUrl,
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_s4_test_fixture",
    CMS_ENQUIRY_SERVICE_KEY: testServiceKey,
    CMS_RATE_LIMIT_HMAC_SECRET: testHmacSecret,
  };
  const prev = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  t.after(() => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("db unreachable");
  });

  const req = new Request(`${testOrigin}/api/enquiries`, {
    method: "POST",
    headers: { origin: testOrigin, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Guest",
      phone: "+91 9876543210",
      email: "guest@example.test",
      destination: "France",
    }),
  });
  const res = await receiveEnquiry(req, {
    origin: testOrigin,
    submit: async () => ({ status: 201 }),
  });
  assert.equal(res.status, 503);
});

test("sealPkceGrantSession binds ciphertext to flowId and rejects tampering", () => {
  const env = makeTestEnv();
  const flowA = "11111111-1111-4111-8111-111111111111";
  const flowB = "22222222-2222-4222-8222-222222222222";
  const payload = { userId: "user-1", email: "a@b.test", tokens: { accessToken: "tok", refreshToken: "ref" } };

  const sealed = sealPkceGrantSession(flowA, payload, env);
  assert.ok(sealed);
  assert.deepEqual(unsealPkceGrantSession(flowA, sealed, env), payload);
  // Cross-flow replay must fail AAD verification
  assert.equal(unsealPkceGrantSession(flowB, sealed, env), null);
  // Tampered ciphertext must fail GCM tag verification
  const tampered = { ...sealed, ct: Buffer.from(randomBytes(24)).toString("base64url") };
  assert.equal(unsealPkceGrantSession(flowA, tampered, env), null);
});

test("durable PKCE recovery supports cross-instance handoff and rejects replay or DB failure", async (t) => {
  const vars = {
    CMS_ORIGIN: testOrigin,
    CMS_SUPABASE_URL: testSupabaseUrl,
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_s4_test_fixture",
    CMS_ADMIN_SERVICE_KEY: testServiceKey,
    CMS_RATE_LIMIT_HMAC_SECRET: testHmacSecret,
  };
  const prev = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  t.after(() => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  // Shared PostgreSQL-like state across two separate Next.js instances
  const flows = new Map();
  let dbDown = false;
  let updatedEmail = null;

  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (dbDown) throw new Error("Simulated DB outage");
    const target = new URL(url);
    const body = init?.body ? JSON.parse(String(init.body)) : {};

    if (target.pathname === "/rest/v1/rpc/cms_rate_limit_check") {
      return Response.json({ allowed: true, hits: 1, retry_after_seconds: 60 });
    }
    if (target.pathname === "/rest/v1/rpc/cms_security_audit_event") {
      return new Response(null, { status: 204 });
    }
    if (target.pathname === "/rest/v1/rpc/cms_pkce_create_flow") {
      flows.set(body.p_flow_id, {
        verifierHash: body.p_verifier_digest,
        stage: "pending",
        grantHash: null,
        sealedSession: null,
      });
      return Response.json({ ok: true });
    }
    if (target.pathname === "/rest/v1/rpc/cms_pkce_claim_callback") {
      const f = flows.get(body.p_flow_id);
      if (!f || f.stage !== "pending" || f.verifierHash !== body.p_verifier_digest) {
        return Response.json({ ok: false, reason: f?.stage === "pending" ? "mismatch" : "replay" });
      }
      f.stage = "exchanging";
      return Response.json({ ok: true });
    }
    if (target.pathname === "/rest/v1/rpc/cms_pkce_issue_grant") {
      const f = flows.get(body.p_flow_id);
      if (!f || f.stage !== "exchanging") return Response.json({ ok: false });
      f.stage = "granted";
      f.grantHash = body.p_grant_handle_hash;
      f.sealedSession = body.p_grant_session_ciphertext;
      return Response.json({ ok: true });
    }
    if (target.pathname === "/rest/v1/rpc/cms_pkce_check_grant") {
      const f = flows.get(body.p_flow_id);
      return Response.json(Boolean(f && f.stage === "granted" && f.grantHash === body.p_grant_handle_hash));
    }
    if (target.pathname === "/rest/v1/rpc/cms_pkce_claim_grant") {
      const f = flows.get(body.p_flow_id);
      if (!f || f.stage !== "granted" || f.grantHash !== body.p_grant_handle_hash) {
        return Response.json({ ok: false, reason: "invalid_or_busy" });
      }
      f.stage = "updating";
      return Response.json({ ok: true, session_ciphertext: f.sealedSession });
    }
    if (target.pathname === "/rest/v1/rpc/cms_pkce_finish_grant") {
      const f = flows.get(body.p_flow_id);
      if (!f) return Response.json({ ok: false });
      if (body.p_consume) flows.delete(body.p_flow_id);
      else f.stage = "granted";
      return Response.json({ ok: true });
    }
    return new Response("unexpected", { status: 500 });
  });

  const instanceA = createRecoveryFlow(Date.now, { durable: true });
  const instanceB = createRecoveryFlow(Date.now, { durable: true });
  const cookies = cookieJar();

  let capturedRedirect = "";
  let sendLinkCalls = 0;
  const auth = {
    origin: testOrigin,
    async sendLink(email, redirectTo) {
      sendLinkCalls++;
      capturedRedirect = redirectTo;
      return "v".repeat(64);
    },
    async exchange(code, verifier) {
      assert.equal(code, "valid-code-123456");
      assert.ok(verifier.length >= 43);
      return {
        tokens: {
          userId: "33333333-3333-4333-8333-333333333333",
          accessToken: "rec-access",
          refreshToken: "rec-refresh",
        },
        async updatePassword() {
          throw new Error("should use updatePasswordWithTokens");
        },
      };
    },
    async updatePasswordWithTokens(tokens, password) {
      assert.equal(tokens.accessToken, "rec-access");
      assert.equal(password, "StrongPassword123!");
      updatedEmail = "admin@example.test";
      return "updated";
    },
  };

  // Step 1: Request on Instance A
  const reqForm = new URLSearchParams({ email: "admin@example.test" });
  const reqRes = await instanceA.requestLink(
    new Request(`${testOrigin}/admin/recovery/request`, {
      method: "POST",
      headers: { origin: testOrigin, "Content-Type": "application/x-www-form-urlencoded" },
      body: reqForm.toString(),
    }),
    auth,
  );
  assert.equal(reqRes.status, 303);
  cookies.apply(reqRes);

  const flowId = new URLSearchParams(new URL(capturedRedirect).hash.slice(1)).get("recovery_flow");
  assert.ok(flowId);

  // Step 2: Callback handled on Instance B (separate process memory!)
  const cbForm = new URLSearchParams({ flow: flowId, code: "valid-code-123456" });
  const cbRes = await instanceB.completeCallback(
    new Request(`${testOrigin}/admin/recovery/complete`, {
      method: "POST",
      headers: { origin: testOrigin, "Content-Type": "application/x-www-form-urlencoded" },
      body: cbForm.toString(),
    }),
    auth,
    cookies,
  );
  assert.equal(cbRes.status, 303);
  assert.match(cbRes.headers.get("location") ?? "", /\/admin\/recovery\/password\?flow=/);
  cookies.apply(cbRes);

  // Replay on Instance A must be rejected
  const replayRes = await instanceA.completeCallback(
    new Request(`${testOrigin}/admin/recovery/complete`, {
      method: "POST",
      headers: { origin: testOrigin, "Content-Type": "application/x-www-form-urlencoded" },
      body: cbForm.toString(),
    }),
    auth,
    cookies,
  );
  assert.equal(replayRes.status, 303);
  assert.match(replayRes.headers.get("location") ?? "", /status=invalid/);

  // Step 3: Check grant and update password back on Instance A
  assert.equal(await instanceA.hasRecovery(flowId, cookies), true);
  const updateForm = new URLSearchParams({
    flow: flowId,
    password: "StrongPassword123!",
    confirmation: "StrongPassword123!",
  });
  const updateRes = await instanceA.updatePassword(
    new Request(`${testOrigin}/admin/recovery/update`, {
      method: "POST",
      headers: { origin: testOrigin, "Content-Type": "application/x-www-form-urlencoded" },
      body: updateForm.toString(),
    }),
    testOrigin,
    cookies,
    auth,
  );
  assert.equal(updateRes.status, 303);
  assert.match(updateRes.headers.get("location") ?? "", /status=password-updated/);
  assert.equal(updatedEmail, "admin@example.test");
  cookies.apply(updateRes);
  assert.equal(await instanceB.hasRecovery(flowId, cookies), false);

  // Step 4: DB outage fails closed (no link sent, no flow created) on requestLink
  dbDown = true;
  const beforeOutageCalls = sendLinkCalls;
  const outageRes = await instanceA.requestLink(
    new Request(`${testOrigin}/admin/recovery/request`, {
      method: "POST",
      headers: { origin: testOrigin, "Content-Type": "application/x-www-form-urlencoded" },
      body: reqForm.toString(),
    }),
    auth,
  );
  assert.equal(outageRes.status, 303);
  assert.equal(sendLinkCalls, beforeOutageCalls);
});

test("recordStructuredSecurityAudit sends PII-free payload and returns boolean status", async () => {
  const env = makeTestEnv();
  let capturedBody = null;
  const ok = await recordStructuredSecurityAudit(
    {
      eventType: "login_failed",
      outcome: "denied",
      targetResource: "auth:login",
      reasonCode: "invalid_credentials",
      correlationId: "req-123",
      sourceContext: "http",
    },
    {
      env,
      fetcher: async (_url, init) => {
        capturedBody = JSON.parse(String(init.body));
        return new Response(null, { status: 204 });
      },
    },
  );
  assert.equal(ok, true);
  assert.deepEqual(capturedBody, {
    p_actor_id: null,
    p_target_user_id: null,
    p_event_type: "login_failed",
    p_outcome: "denied",
    p_target_resource: "auth:login",
    p_reason_code: "invalid_credentials",
    p_correlation_id: "req-123",
    p_source_context: "http",
  });

  const failed = await recordStructuredSecurityAudit(
    { eventType: "login_failed", outcome: "denied" },
    {
      env,
      fetcher: async () => new Response("error", { status: 500 }),
    },
  );
  assert.equal(failed, false);
});
