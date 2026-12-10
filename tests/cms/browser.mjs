import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.CMS_PLAYWRIGHT_MODULE ?? "playwright");
const roles = ["super_admin", "editor", "viewer", "inactive", "missing", "unknown"];
const profiles = new Map(roles.map((role, index) => {
  const id = "10000000-0000-4000-8000-00000000000" + (index + 1);
  const user = {
    id, email: role + "@example.test", aud: "authenticated", role: "authenticated",
    app_metadata: { provider: "email" },
    user_metadata: { role: "super_admin", padding: "x".repeat(3400) },
    created_at: "2026-01-01T00:00:00Z",
  };
  const profile = { id, role: role === "inactive" ? "editor" : role, is_active: role !== "inactive",
    display_name: "Test " + role, revision: 0 };
  return [role, { user, profile }];
}));
const tokens = new Map();
const refreshTokens = new Map();
let refreshes = 0;
let providerOutage = false;
let lastRoleChange;
const password = "fixture-only-password";
const testServiceKey = "sb_secret_loopback_test_fixture";
const testRateLimitSecret = "browser-test-rate-limit-secret-1234";
const payload = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
function issue(user, expiresIn = 900) {
  const expires = Math.floor(Date.now() / 1000) + expiresIn;
  const unsigned = payload({ alg: "HS256", typ: "JWT" }) + "." + payload({
    sub: user.id, exp: expires, aud: "authenticated", role: "authenticated", jti: randomUUID(),
    amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
  });
  const access = unsigned + "." + createHmac("sha256", "isolated-test-only").update(unsigned).digest("base64url");
  const session = {
    access_token: access, refresh_token: randomUUID(), expires_at: expires,
    expires_in: expiresIn, token_type: "bearer", user,
  };
  tokens.set(access, session);
  refreshTokens.set(session.refresh_token, session);
  return session;
}

const upstream = createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  const reply = (status, body) => {
    response.writeHead(status, { "content-type": "application/json", "X-Supabase-Api-Version": "2024-01-01" });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  };
  if (providerOutage) return reply(502, { code: "unexpected_failure", message: "fixture offline" });
  const bearer = request.headers.authorization?.replace(/^Bearer /, "");
  const current = tokens.get(bearer);
  if (url.pathname === "/auth/v1/token") {
    let text = "";
    for await (const chunk of request) text += chunk;
    const input = JSON.parse(text);
    if (url.searchParams.get("grant_type") === "refresh_token") {
      const old = refreshTokens.get(input.refresh_token);
      if (!old) return reply(400, { code: "refresh_token_not_found", message: "Invalid refresh" });
      refreshTokens.delete(old.refresh_token);
      refreshes += 1;
      return reply(200, issue(old.user));
    }
    const user = [...profiles.values()].find((row) => row.user.email === input.email)?.user;
    if (!user || input.password !== password) return reply(400, { code: "invalid_credentials", message: "Invalid login" });
    return reply(200, issue(user));
  }
  if (url.pathname === "/rest/v1/rpc/cms_rate_limit_check") {
    if (request.headers.apikey !== testServiceKey) return reply(401, { code: "unauthorized", message: "Invalid service key" });
    return reply(200, { allowed: true, hits: 1, retry_after_seconds: 300 });
  }
  if (url.pathname === "/rest/v1/rpc/cms_security_audit_event") {
    if (request.headers.apikey !== testServiceKey) return reply(401, { code: "unauthorized", message: "Invalid service key" });
    return reply(204);
  }
  if (request.method === "POST" && /^\/auth\/v1\/admin\/users\/[0-9a-f-]+\/logout$/.test(url.pathname)) {
    if (request.headers.apikey !== testServiceKey || bearer !== testServiceKey) {
      return reply(401, { code: "unauthorized", message: "Invalid service key" });
    }
    return reply(204);
  }
  if (!current || current.expires_at <= Date.now() / 1000) {
    return reply(401, { code: "bad_jwt", message: "Invalid session" });
  }
  if (url.pathname === "/auth/v1/user") return reply(200, current.user);
  if (url.pathname === "/auth/v1/logout") {
    refreshTokens.delete(current.refresh_token);
    tokens.delete(bearer);
    return reply(204);
  }
  const entry = [...profiles.values()].find((row) => row.user.id === current.user.id);
  if (url.pathname === "/rest/v1/admin_profiles") return reply(200, entry.profile.role === "missing" ? [] : [entry.profile]);
  if (url.pathname === "/rest/v1/rpc/cms_list_admin_profiles") return reply(200, [entry.profile]);
  if (url.pathname === "/rest/v1/rpc/cms_update_admin_profile") {
    if (entry.profile.role !== "super_admin") return reply(403, { code: "42501", message: "Denied" });
    let body = "";
    for await (const chunk of request) body += chunk;
    lastRoleChange = JSON.parse(body);
    return reply(204);
  }
  return reply(404, { code: "not_found", message: "Fixture route unavailable" });
});

const bind = (server) => new Promise((ok, reject) => server.once("error", reject).listen(0, "127.0.0.1", ok));
const stop = (server) => new Promise((ok) => server.close(ok));
await bind(upstream);
const portSelector = createServer();
await bind(portSelector);
const port = portSelector.address().port;
await stop(portSelector);

const origin = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1",
  "--port", String(port)], {
  windowsHide: true,
  env: { ...process.env, CMS_ORIGIN: origin, CMS_SUPABASE_URL: "http://127.0.0.1:" + upstream.address().port,
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_loopback_test_fixture",
    CMS_ADMIN_SERVICE_KEY: testServiceKey,
    CMS_RATE_LIMIT_HMAC_SECRET: testRateLimitSecret },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
child.stdout.on("data", (chunk) => { serverOutput += chunk; });
child.stderr.on("data", (chunk) => { serverOutput += chunk; });

const fetchSession = (context) => context.request.get(origin + "/api/admin/session");
const assertPrivate = (response) => {
  const header = response.headers()["cache-control"];
  assert.match(header ?? "", /private/);
  assert.match(header ?? "", /no-store/);
};
const post = (context, path, data, requestOrigin = origin) => context.request.post(origin + path, {
  headers: { origin: requestOrigin }, form: data, maxRedirects: 0,
});
const signIn = (context, role, next = "/admin") => post(context, "/api/admin/auth/login", {
  email: role + "@example.test", password, next,
});
const cookieName = /^cms-session(?:\.\d+)?$/;
function cookieParts(data) {
  const value = "base64-" + payload(data);
  return value.match(/.{1,3000}/g).map((part, index, list) => ({
    name: list.length > 1 ? "cms-session." + index : "cms-session",
    value: part, url: origin, httpOnly: true,
  }));
}
async function isolation(page) {
  const assets = await page.evaluate(() => ({
    resources: performance.getEntriesByType("resource").map((entry) => entry.name),
    dom: [...document.querySelectorAll("link[href], script[src]")].map((el) => el.getAttribute("href") ?? el.getAttribute("src")),
    legacy: ["jQuery", "Swiper", "gsap", "WOW", "ScrollTrigger"].filter((name) => name in window),
  }));
  assert.ok([...assets.resources, ...assets.dom].every((name) => !/\/assets\/(css|js)\//.test(name)));
  assert.deepEqual(assets.legacy, []);
  assert.equal(await page.locator("#sticky-header,.rc-mnav,#rc-sidebar,footer").count(), 0);
}

async function fillEnquiry(page, name) {
  await page.getByRole("textbox", { name: "Your name" }).fill(name);
  await page.getByRole("textbox", { name: /Phone|WhatsApp/i }).fill("+12025550100");
}

async function postEnquiry(page) {
  const post = page.waitForRequest((request) => new URL(request.url()).pathname === "/api/enquiry");
  await page.locator(".rc-contact-form button[type=submit]").click();
  const request = await post;
  await page.waitForFunction(() => !document.querySelector(".rc-contact-form button[type=submit]").disabled);
  return request.postDataJSON();
}

async function enquiryRetries(browser) {
  const path = "/contact#send-enquiry?from=home&arrive=2030-01-01";
  const originalName = "Synthetic Enquiry Traveller";
  const changedName = "Changed Synthetic Traveller";
  const page = await browser.newPage();
  try {
    await page.clock.setFixedTime(new Date("2030-01-01T12:00:00Z"));
    let responseStatus = null;
    await page.route("**/api/enquiry", (route) => responseStatus === null ? route.abort("timedout") :
      route.fulfill({ status: responseStatus, json: responseStatus === 201 ? { ok: true } : { error: "Fixture response" } }));
    await page.goto(origin + path);
    await page.waitForURL(/#send-enquiry\?from=home$/);
    await page.waitForFunction(() => document.querySelector('input[name="travelDate"]').value === "2030-01-01");
    await fillEnquiry(page, originalName);
    const first = await postEnquiry(page);
    assert.equal(first.source, "homepage-booking");
    assert.equal(first.travelDate, "2030-01-01");
    const pending = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("rc-enquiry-pending-v1")));
    const record = await pending();
    assert.deepEqual(Object.keys(record).sort(), ["expiresAt", "fingerprint", "id"]);
    assert.equal(record.id, first.requestId);
    assert.match(record.fingerprint, /^[a-f0-9]{64}$/);

    responseStatus = 503;
    assert.deepEqual(await postEnquiry(page), first);
    await page.clock.setFixedTime(new Date("2030-01-02T06:00:00Z"));
    await page.reload();
    await fillEnquiry(page, originalName);
    await page.getByRole("combobox", { name: "Travel date" }).click();
    await page.getByRole("button", { name: /, 1 January 2030$/ }).click();
    assert.deepEqual(await postEnquiry(page), first);

    responseStatus = 409;
    await fillEnquiry(page, changedName);
    const changed = await postEnquiry(page);
    assert.notEqual(changed.requestId, first.requestId);
    assert.equal(await pending(), null);

    responseStatus = 400;
    const invalid = await postEnquiry(page);
    assert.notEqual(invalid.requestId, changed.requestId);
    assert.equal(await pending(), null);

    responseStatus = 201;
    const accepted = await postEnquiry(page);
    assert.notEqual(accepted.requestId, invalid.requestId);
    assert.equal(await pending(), null);

    responseStatus = 503;
    await fillEnquiry(page, originalName);
    const expiring = await postEnquiry(page);
    await page.clock.setFixedTime(new Date("2030-01-03T07:00:00Z"));
    await page.reload();
    await fillEnquiry(page, originalName);
    const later = await postEnquiry(page);
    assert.deepEqual({ ...later, requestId: expiring.requestId }, expiring);
    assert.notEqual(later.requestId, expiring.requestId);
    console.log("PASS enquiry retry after timeout and reload, past-date selection, payload edits, terminal clearing, and expiration");
  } finally {
    await page.close();
  }

  const blocked = await browser.newPage();
  try {
    await blocked.addInitScript(() => Object.defineProperty(window, "sessionStorage", {
      get() { throw new DOMException("Storage disabled", "SecurityError"); },
    }));
    await blocked.route("**/api/enquiry", (route) => route.fulfill({ status: 503, json: { error: "Fixture response" } }));
    await blocked.goto(origin + "/contact");
    await fillEnquiry(blocked, originalName);
    const first = await postEnquiry(blocked);
    assert.deepEqual(await postEnquiry(blocked), first);
    console.log("PASS enquiry can submit and retry in memory with browser storage disabled");
  } finally {
    await blocked.close();
  }
}

let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 100 && !ready && child.exitCode === null; attempt += 1) {
    try { ready = (await fetch(origin + "/admin/login")).ok; } catch { await wait(100); }
  }
  assert.equal(ready, true, serverOutput);
  browser = await chromium.launch({ headless: true,
    ...(process.env.CMS_CHROMIUM_EXECUTABLE ? { executablePath: process.env.CMS_CHROMIUM_EXECUTABLE } : {}) });

  const anonymous = await browser.newContext();
  const anonPage = await anonymous.newPage();
  await anonPage.goto(origin + "/admin");
  assert.equal(new URL(anonPage.url()).pathname, "/admin/login");
  // Password visibility toggle on /admin/login: hidden by default, toggles cleanly, preserves value, never submits
  const loginPw = anonPage.locator('input[name="password"]');
  const loginToggle = anonPage.locator('button[data-password-toggle="true"]');
  assert.equal(await loginPw.getAttribute("type"), "password");
  assert.equal(await loginToggle.getAttribute("type"), "button");
  assert.equal(await loginToggle.getAttribute("aria-label"), "Show password");
  await loginPw.fill("RoyalCastellane#2026");
  await loginToggle.click();
  assert.equal(await loginPw.getAttribute("type"), "text");
  assert.equal(await loginPw.inputValue(), "RoyalCastellane#2026");
  assert.equal(await loginToggle.getAttribute("aria-label"), "Hide password");
  assert.equal(await loginToggle.getAttribute("aria-pressed"), "true");
  assert.equal(new URL(anonPage.url()).pathname, "/admin/login");
  await loginToggle.press("Space");
  assert.equal(await loginPw.getAttribute("type"), "password");
  assert.equal(await loginPw.inputValue(), "RoyalCastellane#2026");
  assert.equal(await loginToggle.getAttribute("aria-label"), "Show password");
  await loginPw.fill("");
  await isolation(anonPage);
  let response = await fetchSession(anonymous);
  assert.equal(response.status(), 401);
  assertPrivate(response);
  response = await post(anonymous, "/api/admin/administrators", {});
  assert.equal(response.status(), 401);
  response = await post(anonymous, "/api/admin/auth/login", {}, "https://foreign.example");
  assert.equal(response.status(), 403);
  assertPrivate(response);
  console.log("PASS anonymous browser/page/API gates, cross-origin rejection, and cache headers");

  for (const role of ["inactive", "missing", "unknown"]) {
    const context = await browser.newContext();
    const rejected = await signIn(context, role);
    assert.equal(rejected.status(), 303);
    assert.equal(rejected.headers().location, "/admin/login?error=credentials");
    assert.ok((await context.cookies()).every((cookie) => !cookieName.test(cookie.name)));
    await context.close();
  }
  console.log("PASS inactive, missing, and unknown profiles do not retain auth cookies");

  const viewer = await browser.newContext();
  const manager = await browser.newContext();
  for (const [context, role] of [[viewer, "viewer"], [manager, "super_admin"]]) {
    response = await signIn(context, role, "//foreign.example");
    assert.equal(response.status(), 303);
    assert.equal(response.headers().location, "/admin");
    assertPrivate(response);
    const cookies = (await context.cookies()).filter((cookie) => cookieName.test(cookie.name));
    assert.ok(cookies.length >= 2 && cookies.every((cookie) => cookie.httpOnly && !cookie.secure &&
      cookie.sameSite === "Lax" && cookie.path === "/"));
    const session = await fetchSession(context);
    assertPrivate(session);
    assert.equal(session.status(), 200);
    assert.equal((await session.json()).role, role);
  }
  const viewerPage = await viewer.newPage();
  const managerPage = await manager.newPage();
  await viewerPage.goto(origin + "/admin/administrators");
  await viewerPage.waitForURL("**/admin/access-denied");
  assert.equal(new URL(viewerPage.url()).pathname, "/admin/access-denied");
  await managerPage.goto(origin + "/admin/administrators");
  await managerPage.getByRole("heading", { name: "Administrators" }).waitFor();
  await isolation(managerPage);
  assert.doesNotMatch(await managerPage.evaluate(() => document.cookie), /cms-session/);
  assert.equal((await post(viewer, "/api/admin/administrators", { role: "super_admin" })).status(), 403);
  const editor = await browser.newContext();
  assert.equal((await signIn(editor, "editor")).status(), 303);
  assert.deepEqual((await (await fetchSession(editor)).json()).permissions,
    ["cms:read", "content:write", "enquiries:read", "enquiries:write"]);
  assert.equal((await post(editor, "/api/admin/administrators", { role: "super_admin" })).status(), 403);
  await editor.close();
  response = await post(manager, "/api/admin/administrators", {
    id: profiles.get("editor").user.id, role: "viewer", active: "true", revision: "0", actorId: profiles.get("viewer").user.id,
  });
  assert.equal(response.status(), 303);
  assert.equal(response.headers().location, "/admin/administrators");
  assert.deepEqual(lastRoleChange, {
    p_target_id: profiles.get("editor").user.id, p_role: "viewer", p_active: true, p_expected_revision: 0,
  });
  console.log("PASS administrator mutation forwards only validated target fields");
  console.log("PASS actual Route Handlers, live role isolation, inaccessible HttpOnly chunks, and safe redirect");

  const context = await browser.newContext();
  const localUser = profiles.get("viewer").user;
  const tampered = issue(localUser);
  tampered.access_token = tampered.access_token.replace(/.$/, (last) => last === "x" ? "y" : "x");
  await context.addCookies(cookieParts(tampered));
  response = await fetchSession(context);
  assert.equal(response.status(), 401);
  assert.ok((await context.cookies()).every((cookie) => !cookieName.test(cookie.name)));

  const expired = issue(localUser, -30);
  refreshTokens.delete(expired.refresh_token);
  await context.addCookies(cookieParts(expired));
  response = await fetchSession(context);
  assert.equal(response.status(), 401);
  const refreshable = issue(localUser, -30);
  await context.addCookies(cookieParts(refreshable));
  response = await fetchSession(context);
  assert.equal(response.status(), 200);
  assertPrivate(response);
  assert.ok(refreshes > 0);
  assert.ok(response.headersArray().some(({ name, value }) => name.toLowerCase() === "set-cookie" && /HttpOnly/i.test(value)));
  console.log("PASS rejected tampered/expired cookies and Proxy refresh for a valid underlying session");

  response = await post(viewer, "/api/admin/auth/logout", {}, "https://foreign.example");
  assert.equal(response.status(), 403);
  assert.equal((await fetchSession(viewer)).status(), 200);
  response = await post(viewer, "/api/admin/auth/logout", {});
  assert.equal(response.status(), 303);
  assert.match(response.headers().location, /\/admin\/login$/);
  assert.ok((await viewer.cookies()).every((cookie) => !cookieName.test(cookie.name)));
  assert.equal((await fetchSession(viewer)).status(), 401);
  assert.equal((await fetchSession(manager)).status(), 200);
  providerOutage = true;
  response = await fetchSession(manager);
  assert.equal(response.status(), 503);
  assertPrivate(response);
  providerOutage = false;
  console.log("PASS same-origin logout, provider revocation, cookie clearing, separate sessions, and outage fail-closed");

  await enquiryRetries(browser);

  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    for (const path of ["/", "/about", "/blog", "/blog/life-on-the-kerala-backwaters", "/contact"]) {
      const result = await page.goto(origin + path);
      assert.equal(result.status(), 200, path);
      assert.doesNotMatch(result.headers()["cache-control"] ?? "", /private/);
      await page.waitForFunction(() => window.jQuery && window.Swiper && window.WOW && window.ScrollTrigger);
      assert.equal(await page.locator('link[rel="stylesheet"][href^="/assets/css/"]').count(), 13);
      assert.equal(await page.locator('script[src^="/assets/js/"]').count(), 19);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    assert.equal((await page.goto(origin + "/blog/invalid-article")).status(), 404);
    await page.goto(origin + "/");
    await page.waitForFunction(() => window.jQuery);
    await page.goto(origin + "/admin/login");
    await isolation(page);
    await page.getByRole("link", { name: "Back to the website" }).click();
    await page.waitForFunction(() => window.Swiper && window.jQuery);
    await page.close();
    console.log("PASS " + width + "px public route and 404 regression checks, admin isolation, and both directions of navigation");
  }
} finally {
  if (browser) await browser.close();
  child.kill();
  await stop(upstream);
}
