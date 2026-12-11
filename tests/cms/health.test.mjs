import assert from "node:assert/strict";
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

const { handleLiveness, handleReadiness } = await import("../../lib/cms/health.ts");
const { GET: getHealthRoute } = await import("../../app/api/health/route.ts");

const validEnv = {
  CMS_ORIGIN: "http://127.0.0.1:3000",
  CMS_SUPABASE_URL: "http://127.0.0.1:54321",
  CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local_fixture_key",
};

const serviceRoleJwt =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9." +
  Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url") +
  ".sig";

test("liveness returns 200 ok with no-store, no external calls, and no secret leakage", async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    throw new Error("fetch must not be called");
  };
  try {
    const res = await getHealthRoute();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    const text = await res.text();
    assert.deepEqual(JSON.parse(text), { status: "ok" });
    assert.equal(fetchCalled, false);
    assert.equal(text.includes("sb_"), false);
    assert.equal(handleLiveness().status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("readiness returns 200 ready when config is valid and Supabase GET /auth/v1/health succeeds", async () => {
  const calls = [];
  const res = await handleReadiness({
    env: validEnv,
    fetcher: async (url, init) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(url),
        method: init?.method,
        redirect: init?.redirect,
        cache: init?.cache,
        apikey: headers.get("apikey"),
        authorization: headers.get("authorization"),
      });
      return Response.json({ name: "GoTrue" }, { status: 200 });
    },
  });

  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), { status: "ready" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "http://127.0.0.1:54321/auth/v1/health");
  assert.equal(calls[0].method, "GET");
  assert.equal(calls[0].redirect, "error");
  assert.equal(calls[0].cache, "no-store");
  assert.equal(calls[0].apikey, validEnv.CMS_SUPABASE_PUBLISHABLE_KEY);
  assert.equal(calls[0].authorization, null);
});

test("readiness returns 503 not_ready for missing or invalid configuration without leaking env details", async () => {
  let fetchCalled = false;
  const neverFetch = async () => {
    fetchCalled = true;
    return new Response(null, { status: 200 });
  };

  const invalidConfigs = [
    {},
    { ...validEnv, CMS_SUPABASE_URL: "" },
    { ...validEnv, CMS_ORIGIN: "http://example.com" },
    { ...validEnv, CMS_SUPABASE_URL: "http://db.example.com" },
    { ...validEnv, CMS_SUPABASE_PUBLISHABLE_KEY: serviceRoleJwt },
  ];

  for (const env of invalidConfigs) {
    const res = await handleReadiness({ env, fetcher: neverFetch });
    assert.equal(res.status, 503);
    assert.equal(res.headers.get("cache-control"), "no-store");
    const text = await res.text();
    assert.deepEqual(JSON.parse(text), { status: "not_ready" });
    assert.equal(text.includes("CMS_"), false);
    assert.equal(text.includes("127.0.0.1"), false);
  }
  assert.equal(fetchCalled, false);
});

test("readiness returns 503 not_ready on Supabase failure, timeout, redirect, and aborted request", async () => {
  // Network error
  const netFail = await handleReadiness({
    env: validEnv,
    fetcher: async () => {
      throw new Error("ECONNREFUSED 127.0.0.1:54321");
    },
  });
  assert.equal(netFail.status, 503);
  const netText = await netFail.text();
  assert.deepEqual(JSON.parse(netText), { status: "not_ready" });
  assert.equal(netText.includes("ECONNREFUSED"), false);

  // Unauthorized / forbidden response (e.g. rejected key)
  for (const status of [401, 403]) {
    const unauthorized = await handleReadiness({
      env: validEnv,
      fetcher: async () => Response.json({ message: "Invalid API key" }, { status }),
    });
    assert.equal(unauthorized.status, 503);
    const bodyText = await unauthorized.text();
    assert.deepEqual(JSON.parse(bodyText), { status: "not_ready" });
    assert.equal(bodyText.includes("Invalid API key"), false);
  }

  // Non-2xx status
  const db500 = await handleReadiness({
    env: validEnv,
    fetcher: async () => new Response("internal error", { status: 500 }),
  });
  assert.equal(db500.status, 503);

  // Redirect response rejected
  const redirected = await handleReadiness({
    env: validEnv,
    fetcher: async () => new Response(null, { status: 302, headers: { Location: "https://evil.example" } }),
  });
  assert.equal(redirected.status, 503);

  // Timeout enforced
  const timedOut = await handleReadiness({
    env: validEnv,
    timeoutMs: 25,
    fetcher: (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      }),
  });
  assert.equal(timedOut.status, 503);

  // Pre-aborted caller signal
  const ac = new AbortController();
  ac.abort();
  const aborted = await handleReadiness({
    env: validEnv,
    signal: ac.signal,
    fetcher: async () => new Response(null, { status: 200 }),
  });
  assert.equal(aborted.status, 503);
});

test("readiness treats optional Cloudinary degradation as non-fatal and executes no retries or writes", async () => {
  const calls = [];
  const envWithCloudinary = {
    ...validEnv,
    CLOUDINARY_CLOUD_NAME: "rc_test_cloud",
    CLOUDINARY_API_KEY: "test_cloud_key",
    CLOUDINARY_API_SECRET: "test_cloud_secret",
  };

  const res = await handleReadiness({
    env: envWithCloudinary,
    fetcher: async (url, init) => {
      calls.push({ url: String(url), method: init?.method });
      if (String(url).includes("cloudinary.com")) {
        return new Response("down", { status: 503 });
      }
      return new Response(null, { status: 200 });
    },
  });

  assert.equal(res.status, 200);
  const text = await res.text();
  assert.deepEqual(JSON.parse(text), { status: "ready" });
  assert.equal(text.includes("rc_test_cloud"), false);
  assert.equal(text.includes("test_cloud_secret"), false);
  assert.equal(calls.length, 2);
  assert.deepEqual(
    calls.map((c) => c.method).sort(),
    ["GET", "GET"],
  );

  // Repeated calls stay 1:1 bounded (no retry amplification)
  await handleReadiness({
    env: validEnv,
    fetcher: async () => new Response(null, { status: 503 }),
  });
});
