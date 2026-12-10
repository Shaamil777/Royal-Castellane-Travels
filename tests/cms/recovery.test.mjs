import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempDisposableSync } from "node:fs";
import { createServer } from "node:http";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { runInNewContext } from "node:vm";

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

const { GET: callbackPage } = await import("../../app/(cms)/admin/(entry)/recovery/callback/route.ts");
const { createRecoveryFlow } = await import("../../lib/cms/recovery.ts");
const { createCmsRecoveryAuth } = await import("../../lib/cms/auth/recovery.ts");
const { createSupabaseProvider } = await import("../../lib/cms/auth/supabase.ts");
const { checkCmsAccess } = await import("../../lib/cms/access.ts");

const origin = "https://cms.example.test";
const callbackPath = "/admin/recovery/callback";
const requestPath = "/admin/recovery/request";
const updatePath = "/admin/recovery/update";
const cancelPath = "/admin/recovery/cancel";
const testFlow = "10000000-0000-4000-8000-000000000001";
const firstCode = "synthetic-first-code";
const secondCode = "synthetic-second-code";
const newPassword = "New fixture password 42";
const post = (path, fields, from = origin) => new Request(origin + path, {
  method: "POST", headers: { Origin: from }, body: new URLSearchParams(fields),
});
const bounce = (response, location) => {
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("Location"), location);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
};

function cookieJar() {
  const records = new Map();
  return {
    get: (name) => records.get(name),
    getAll: () => [...records.values()],
    set: (name, value) => records.set(name, { name, value }),
    apply(response) {
      for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(";");
        const separator = pair.indexOf("=");
        const name = pair.slice(0, separator);
        if (/; Max-Age=0(?:;|$)/.test(cookie)) records.delete(name);
        else records.set(name, { name, value: pair.slice(separator + 1) });
      }
    },
  };
}

function authFixture() {
  const links = new Map();
  const codeVerifiers = new Map([[firstCode, "a".repeat(64)], [secondCode, "b".repeat(64)]]);
  const exchanges = [];
  const changes = [];
  const auth = {
    origin,
    async sendLink(email, redirectTo) {
      const callback = new URL(redirectTo);
      links.set(email, callback);
      if (email === "unknown@example.test") return null;
      return codeVerifiers.get(email === "second@example.test" ? secondCode : firstCode);
    },
    async exchange(code, verifier) {
      exchanges.push(code);
      if (!codeVerifiers.has(code) || codeVerifiers.get(code) !== verifier) return null;
      codeVerifiers.delete(code);
      return { async updatePassword(password) { changes.push(password === newPassword); return "updated"; } };
    },
  };
  return { auth, links, exchanges, changes };
}

async function begin(recovery, fixture, cookies, email = "first@example.test") {
  const response = await recovery.requestLink(post(requestPath, { email }), fixture.auth);
  bounce(response, "/admin/recovery?status=sent");
  cookies.apply(response);
  const url = fixture.links.get(email);
  assert.equal(url.origin + url.pathname, origin + callbackPath);
  assert.equal(url.search, "");
  const flow = new URLSearchParams(url.hash.slice(1)).get("recovery_flow");
  assert.ok(flow);
  return { flow, response };
}

const complete = (recovery, auth, cookies, flow, code = firstCode) =>
  recovery.completeCallback(post(callbackPath, { flow, code }), auth, cookies);
const submit = (recovery, cookies, flow, fields) =>
  recovery.updatePassword(post(updatePath, { flow, ...fields }), origin, cookies);
const fields = { password: newPassword, confirmation: newPassword };
const passwordPage = (flow) => "/admin/recovery/password?flow=" + flow;
const invalid = "/admin/recovery?status=invalid";

test("the callback bridge strips the code and fragment before permitting a body-only POST", async () => {
  const response = callbackPage();
  assert.equal(response.headers.get("Referrer-Policy"), "strict-origin");
  assert.match(response.headers.get("Content-Security-Policy"), /default-src 'none'.*form-action 'self'/);
  const html = await response.text();
  const script = /<script[^>]*>([\s\S]*?)<\/script>/.exec(html)[1];
  const run = (search, hash) => {
    let cleaned = false;
    let submitForm;
    const elements = {
      confirm: {
        hidden: true,
        addEventListener(event, handler) {
          assert.equal(event, "formdata");
          assert.ok(cleaned);
          submitForm = handler;
        },
      },
      cancel: { hidden: true, addEventListener() {} },
      invalid: { hidden: true },
    };
    runInNewContext(script, {
      URLSearchParams,
      document: { getElementById: (name) => elements[name] },
      window: {
        location: { search, hash, pathname: callbackPath },
        history: { replaceState: (_state, _title, path) => { cleaned = path === callbackPath; } },
      },
    });
    const body = new FormData();
    submitForm?.({ formData: body });
    return { cleaned, valid: !elements.confirm.hidden, fieldsMatch: body.get("flow") === testFlow && body.get("code") === firstCode };
  };
  const hash = "#recovery_flow=" + testFlow;
  assert.deepEqual(run("?code=" + firstCode, hash),
    { cleaned: true, valid: true, fieldsMatch: true });
  for (const [query, fragment] of [
    ["", hash],
    ["?code=" + firstCode + "&code=" + secondCode, hash],
    ["?code=" + firstCode, hash + "&access_token=fixture"],
    ["?code=" + firstCode, "#token_hash=obsolete&type=recovery"],
  ]) {
    assert.deepEqual(run(query, fragment), { cleaned: true, valid: false, fieldsMatch: false });
  }
});

test("reset requests preserve the exact callback path, protect the cookie, and keep provider outcomes private", async () => {
  const recovery = createRecoveryFlow(Date.now, { durable: false });
  const fixture = authFixture();
  const cookies = cookieJar();
  const { response, flow } = await begin(recovery, fixture, cookies);
  const verifierCookie = response.headers.get("Set-Cookie");
  assert.match(verifierCookie, /Path=\/admin\/recovery; Max-Age=900; HttpOnly; SameSite=Strict; Secure$/);
  assert.ok(cookies.get("cms-recovery-pkce-" + flow));
  const rejected = await recovery.requestLink(post(requestPath, { email: "unknown@example.test" }), fixture.auth);
  bounce(rejected, "/admin/recovery?status=sent");
  assert.equal(rejected.headers.get("Set-Cookie"), null);
  const crossOrigin = await recovery.requestLink(
    post(requestPath, { email: "cross-origin@example.test" }, "https://foreign.example.test"), fixture.auth,
  );
  assert.equal(crossOrigin.status, 403);
  assert.equal(fixture.links.has("cross-origin@example.test"), false);
});

test("the callback rejects null and foreign origins before checking the verifier", async () => {
  const recovery = createRecoveryFlow(Date.now, { durable: false });
  const fixture = authFixture();
  const cookies = cookieJar();
  const { flow } = await begin(recovery, fixture, cookies);
  for (const from of ["null", "https://foreign.example.test"]) {
    const rejected = await recovery.completeCallback(
      post(callbackPath, { flow, code: firstCode }, from), fixture.auth, cookies,
    );
    assert.equal(rejected.status, 403);
    assert.deepEqual(await rejected.json(), { error: "Forbidden" });
    assert.equal(rejected.headers.get("Set-Cookie"), null);
  }
  assert.deepEqual(fixture.exchanges, []);
  bounce(await complete(recovery, fixture.auth, cookies, flow), passwordPage(flow));
});

test("Chromium sends the real origin for the callback's native recovery form", {
  skip: !process.env.CMS_CHROMIUM_EXECUTABLE && "Set CMS_CHROMIUM_EXECUTABLE to an installed Chromium browser",
}, async (t) => {
  const recovery = createRecoveryFlow(Date.now, { durable: false });
  const fixture = authFixture();
  let browserRequest;
  let serverError;
  let browserOrigin;
  const server = createServer(async (incoming, outgoing) => {
    function reply(response, body) {
      const headers = Object.fromEntries(response.headers);
      const cookies = response.headers.getSetCookie();
      if (cookies.length) headers["set-cookie"] = cookies;
      outgoing.writeHead(response.status, headers).end(body);
    }

    try {
      const url = new URL(incoming.url, browserOrigin);
      if (url.pathname === "/start") {
        const email = "first@example.test";
        const started = await recovery.requestLink(new Request(browserOrigin + requestPath, {
          method: "POST", headers: { Origin: browserOrigin }, body: new URLSearchParams({ email }),
        }), fixture.auth);
        const callback = fixture.links.get(email);
        callback.searchParams.set("code", firstCode);
        started.headers.set("Location", callback.href);
        reply(started);
      } else if (url.pathname === callbackPath && incoming.method === "GET") {
        const response = callbackPage();
        const html = await response.text();
        const nonce = /<script nonce="([^"]+)">/.exec(html)?.[1];
        assert.ok(nonce);
        // Drive a native button click in the real callback document under its actual CSP.
        reply(response, html.replace("</body>", `<script nonce="${nonce}">document.querySelector("#confirm button").click()</script></body>`));
      } else if (url.pathname === callbackPath && incoming.method === "POST") {
        const chunks = [];
        for await (const chunk of incoming) chunks.push(chunk);
        const cookies = cookieJar();
        for (const pair of (incoming.headers.cookie ?? "").split("; ")) {
          const separator = pair.indexOf("=");
          if (separator > 0) cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
        }
        const headers = new Headers({ "Content-Type": incoming.headers["content-type"] });
        if (incoming.headers.origin) headers.set("Origin", incoming.headers.origin);
        const form = new Request(browserOrigin + callbackPath, {
          method: "POST", headers, body: Buffer.concat(chunks),
        });
        const result = await recovery.completeCallback(form, fixture.auth, cookies);
        browserRequest = { origin: incoming.headers.origin, referer: incoming.headers.referer, status: result.status };
        reply(result, await result.text());
      } else if (url.pathname === "/admin/recovery/password") {
        outgoing.writeHead(200, { "Content-Type": "text/html" }).end("<p>Recovery callback accepted</p>");
      } else {
        outgoing.writeHead(404).end();
      }
    } catch (error) {
      serverError = error;
      if (!outgoing.headersSent) outgoing.writeHead(500);
      outgoing.end();
    }
  });

  const profile = mkdtempDisposableSync(join(tmpdir(), "royal-cms-recovery-browser-"));
  t.after(() => profile.remove());
  t.after(() => new Promise((resolve) => {
    server.closeAllConnections();
    server.close(resolve);
  }));
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  browserOrigin = "http://127.0.0.1:" + server.address().port;
  fixture.auth.origin = browserOrigin;

  const { stdout } = await promisify(execFile)(process.env.CMS_CHROMIUM_EXECUTABLE, [
    "--headless", "--no-first-run", "--disable-background-networking",
    "--user-data-dir=" + profile.path, "--dump-dom", "--virtual-time-budget=5000",
    browserOrigin + "/start",
  ], { timeout: 25_000, windowsHide: true });

  assert.ifError(serverError);
  assert.deepEqual(browserRequest, { origin: browserOrigin, referer: browserOrigin + "/", status: 303 });
  assert.deepEqual(fixture.exchanges, [firstCode]);
  assert.match(stdout, /Recovery callback accepted/);
});

test("missing, malformed, expired, and rejected codes cannot create a recovery grant", async () => {
  for (const [code, attempted] of [["", false], ["bad!", false], ["synthetic-expired-code", true], ["synthetic-invalid-code", true]]) {
    const recovery = createRecoveryFlow(Date.now, { durable: false });
    const fixture = authFixture();
    const cookies = cookieJar();
    const { flow } = await begin(recovery, fixture, cookies);
    const rejected = await complete(recovery, fixture.auth, cookies, flow, code);
    bounce(rejected, invalid);
    assert.match(rejected.headers.get("Set-Cookie"), /Max-Age=0/);
    cookies.apply(rejected);
    assert.equal(cookies.getAll().length, 0);
    assert.equal(await recovery.hasRecovery(flow, cookies), false);
    assert.equal(fixture.exchanges.length, attempted ? 1 : 0);
  }
});

test("missing, mismatched, and expired verifiers never reach the code exchange", async () => {
  let now = 0;
  const recovery = createRecoveryFlow(() => now);
  const fixture = authFixture();
  const cookies = cookieJar();
  const { flow } = await begin(recovery, fixture, cookies);
  const missing = cookieJar();
  const mismatched = cookieJar();
  mismatched.set("cms-recovery-pkce-" + flow, "z".repeat(64));
  for (const otherCookies of [missing, mismatched, cookies]) {
    if (otherCookies === cookies) now = 900_001;
    const rejected = await complete(recovery, fixture.auth, otherCookies, flow);
    bounce(rejected, invalid);
    assert.match(rejected.headers.get("Set-Cookie"), /Max-Age=0/);
  }
  assert.deepEqual(fixture.exchanges, []);
});

test("overlapping requests keep separate cookies and can complete in reverse order", async () => {
  const recovery = createRecoveryFlow(Date.now, { durable: false });
  const fixture = authFixture();
  const cookies = cookieJar();
  const [{ flow: first }, { flow: second }] = await Promise.all([
    begin(recovery, fixture, cookies), begin(recovery, fixture, cookies, "second@example.test"),
  ]);
  assert.notEqual(first, second);
  assert.equal(cookies.getAll().length, 2);
  const secondResult = await complete(recovery, fixture.auth, cookies, second, secondCode);
  bounce(secondResult, passwordPage(second));
  cookies.apply(secondResult);
  assert.ok(cookies.get("cms-recovery-pkce-" + first));
  assert.equal(cookies.get("cms-recovery-pkce-" + second), undefined);
  const firstResult = await complete(recovery, fixture.auth, cookies, first);
  bounce(firstResult, passwordPage(first));
  cookies.apply(firstResult);
  assert.ok((await recovery.hasRecovery(first, cookies)) && (await recovery.hasRecovery(second, cookies)));

  const replay = await complete(recovery, fixture.auth, cookies, first);
  bounce(replay, invalid);
  cookies.apply(replay);
  assert.deepEqual(fixture.exchanges, [secondCode, firstCode]);
  assert.ok((await recovery.hasRecovery(first, cookies)) && (await recovery.hasRecovery(second, cookies)));

  const done = await submit(recovery, cookies, first, fields);
  bounce(done, "/admin/login?status=password-updated");
  cookies.apply(done);
  assert.equal(await recovery.hasRecovery(first, cookies), false);
  assert.ok(await recovery.hasRecovery(second, cookies));
  const cancelled = await recovery.cancel(post(cancelPath, { flow: second }), origin, cookies);
  bounce(cancelled, "/admin/login");
  cookies.apply(cancelled);
  assert.equal(cookies.getAll().length, 0);
  assert.equal(await recovery.hasRecovery(second, cookies), false);
});

test("cancelling a pending verifier blocks exchange and cancellation is same-origin", async () => {
  const recovery = createRecoveryFlow(Date.now, { durable: false });
  const fixture = authFixture();
  const cookies = cookieJar();
  const { flow } = await begin(recovery, fixture, cookies);
  const foreign = await recovery.cancel(post(cancelPath, { flow }, "https://foreign.example.test"), origin, cookies);
  assert.equal(foreign.status, 403);
  assert.ok(cookies.get("cms-recovery-pkce-" + flow));
  const cancelled = await recovery.cancel(post(cancelPath, { flow }), origin, cookies);
  bounce(cancelled, "/admin/login");
  assert.match(cancelled.headers.get("Set-Cookie"), /Max-Age=0/);
  // Even a stale cookie captured before cancellation cannot be used.
  bounce(await complete(recovery, fixture.auth, cookies, flow), invalid);
  assert.deepEqual(fixture.exchanges, []);
  cookies.apply(cancelled);
  assert.equal(cookies.getAll().length, 0);
});

test("password confirmation, authorization, and grant expiry are checked before making an update", async () => {
  let now = 0;
  const recovery = createRecoveryFlow(() => now);
  const fixture = authFixture();
  const cookies = cookieJar();
  const { flow } = await begin(recovery, fixture, cookies);
  bounce(await submit(recovery, cookies, flow, fields), invalid);
  cookies.apply(await complete(recovery, fixture.auth, cookies, flow));
  bounce(await submit(recovery, cookies, flow, { password: "short", confirmation: "short" }),
    passwordPage(flow) + "&status=length");
  bounce(await submit(recovery, cookies, flow, { password: newPassword, confirmation: "different" }),
    passwordPage(flow) + "&status=mismatch");
  bounce(await submit(recovery, cookieJar(), flow, fields), invalid);
  now = 600_001;
  const expired = await submit(recovery, cookies, flow, fields);
  bounce(expired, invalid);
  cookies.apply(expired);
  assert.equal(cookies.getAll().length, 0);
  assert.deepEqual(fixture.changes, []);
});

test("a recovery grant cannot run simultaneous password updates", async () => {
  const recovery = createRecoveryFlow(Date.now, { durable: false });
  const fixture = authFixture();
  let finish;
  let calls = 0;
  const wait = new Promise((resolve) => { finish = resolve; });
  fixture.auth.exchange = async () => ({ async updatePassword() { calls++; return wait; } });
  const cookies = cookieJar();
  const { flow } = await begin(recovery, fixture, cookies);
  cookies.apply(await complete(recovery, fixture.auth, cookies, flow));
  const initial = submit(recovery, cookies, flow, fields);
  assert.equal((await submit(recovery, cookies, flow, fields)).status, 409);
  finish("updated");
  const done = await initial;
  bounce(done, "/admin/login?status=password-updated");
  cookies.apply(done);
  assert.equal(cookies.getAll().length, 0);
  assert.equal(calls, 1);
});

test("the installed SDK sends S256, exchanges a matched verifier, and denies recovery as a normal CMS login", async (t) => {
  const variables = {
    CMS_ORIGIN: origin,
    CMS_SUPABASE_URL: "https://supabase.example.test",
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_fixture",
  };
  const previous = Object.fromEntries(Object.keys(variables).map((name) => [name, process.env[name]]));
  Object.assign(process.env, variables);
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  const user = {
    id: testFlow, email: "admin@example.test", aud: "authenticated", role: "authenticated",
    app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z",
  };
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  const issue = (method) => ({
    access_token: [encode({ alg: "HS256" }), encode({ sub: user.id, exp: expiresAt, amr: [{ method }] }), "fixture"].join("."),
    refresh_token: "fixture-refresh-" + method,
    expires_at: expiresAt, expires_in: 3600, token_type: "bearer", user,
  });
  const recoverySession = issue("otp");
  const normal = issue("password");
  const events = [];
  let redirectTo;
  let challenge;
  let exchanged = false;
  let updated = false;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const target = new URL(url);
    assert.equal(target.origin, variables.CMS_SUPABASE_URL);
    const isRecovery = new Headers(init?.headers).get("Authorization") === "Bearer " + recoverySession.access_token;
    if (target.pathname === "/auth/v1/recover") {
      const body = JSON.parse(init.body);
      assert.equal(body.email, user.email);
      assert.equal(body.code_challenge_method, "s256");
      challenge = body.code_challenge;
      redirectTo = new URL(target.searchParams.get("redirect_to"));
      events.push("send-pkce-link");
      return Response.json({});
    }
    if (target.pathname === "/auth/v1/token" && target.searchParams.get("grant_type") === "pkce") {
      const body = JSON.parse(init.body);
      const matches = body.auth_code === firstCode &&
        createHash("sha256").update(body.code_verifier).digest("base64url") === challenge;
      if (exchanged || !matches) return Response.json({ code: "bad_code_verifier", message: "Rejected fixture code" }, { status: 400 });
      exchanged = true;
      events.push("exchange-pkce");
      return Response.json(recoverySession);
    }
    if (target.pathname === "/auth/v1/user" && init?.method === "PUT") {
      updated = isRecovery && JSON.parse(init.body).password === newPassword;
      events.push(updated ? "recovery-password-update" : "unexpected-password-update");
      return Response.json(user);
    }
    if (target.pathname === "/auth/v1/user") return Response.json(user);
    if (target.pathname === "/auth/v1/logout") {
      events.push(isRecovery ? "revoke-recovery" : "unexpected-revoke");
      return new Response(null, { status: 204 });
    }
    if (target.pathname === "/auth/v1/token" && target.searchParams.get("grant_type") === "password") {
      const input = JSON.parse(init.body);
      if (updated && input.email === user.email && input.password === newPassword) {
        events.push("fresh-password-login");
        return Response.json(normal);
      }
    }
    if (target.pathname === "/rest/v1/admin_profiles") {
      events.push("profile-lookup");
      return Response.json([{ id: user.id, display_name: "Fixture Admin", role: "super_admin", is_active: true }]);
    }
    return Response.json({ code: "unexpected_failure", message: "Unexpected fixture request" }, { status: 500 });
  });

  const port = new Map([["cms-session", "base64-" + encode(recoverySession)]]);
  const ordinary = createSupabaseProvider({
    getAll: () => [...port].map(([name, value]) => ({ name, value })),
    setAll: (updates) => {
      for (const { name, value, options } of updates) {
        if (options.maxAge === 0) port.delete(name);
        else port.set(name, value);
      }
    },
  });
  assert.equal((await checkCmsAccess(ordinary)).status, 401);
  assert.deepEqual(events, []);

  const recovery = createRecoveryFlow(Date.now, { durable: false });
  const cookies = cookieJar();
  cookies.apply(await recovery.requestLink(post(requestPath, { email: user.email }), createCmsRecoveryAuth()));
  assert.equal(redirectTo.origin + redirectTo.pathname, origin + callbackPath);
  const flow = new URLSearchParams(redirectTo.hash.slice(1)).get("recovery_flow");
  assert.ok(flow);
  const callback = await complete(recovery, createCmsRecoveryAuth(), cookies, flow);
  bounce(callback, passwordPage(flow));
  assert.ok(!callback.headers.getSetCookie().join("").includes(recoverySession.access_token));
  cookies.apply(callback);
  const result = await submit(recovery, cookies, flow, fields);
  bounce(result, "/admin/login?status=password-updated");
  assert.equal((await checkCmsAccess(ordinary)).status, 401);
  assert.equal(await ordinary.signIn(user.email, newPassword), true);
  const access = await checkCmsAccess(ordinary, "administrators:manage");
  assert.equal(access.status, 200);
  assert.equal(access.admin.role, "super_admin");
  assert.equal(access.admin.id, user.id);
  assert.deepEqual(events, ["send-pkce-link", "exchange-pkce", "recovery-password-update", "revoke-recovery",
    "fresh-password-login", "profile-lookup"]);
});
