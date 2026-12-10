import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

// Node strips the application's TypeScript types. Resolve its extensionless relative imports.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (source.protocol === "file:" && existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { checkCmsAccess } = await import("../../lib/cms/access.ts");
const { changeAdministrator, login, logout, session } = await import("../../lib/cms/http.ts");
const { createLoginLimiter, safeAdminPath } = await import("../../lib/cms/request-security.ts");
const { buildWorkspaceNavigation } = await import("../../lib/cms/navigation.ts");
const { revokeUserSessions } = await import("../../lib/cms/session-revocation.ts");
const { testAuth, actorId, targetId } = await import("./test-auth.mjs");

const origin = "http://127.0.0.1:3000";
const post = (data = {}, from = origin) => new Request(origin + "/api/admin", {
  method: "POST",
  headers: { Origin: from },
  body: new URLSearchParams(data),
});
const noStore = (response) => assert.equal(response.headers.get("Cache-Control"), "private, no-store");
const credentials = { email: "viewer@example.test", password: "synthetic-password" };

test("anonymous, tampered and expired sessions cannot read the protected endpoint", async () => {
  for (const token of [null, "tampered", "expired"]) {
    const response = await session(testAuth({ token }));
    assert.equal(response.status, 401);
    noStore(response);
  }
});

test("identity without an active matching, recognized profile is denied", async () => {
  for (const fixture of [
    { profile: null },
    { profile: { id: actorId, role: "editor", is_active: false } },
    { profile: { id: actorId, role: "unknown", is_active: true } },
    { profile: { id: targetId, role: "super_admin", is_active: true } },
  ]) {
    const response = await session(testAuth(fixture));
    assert.equal(response.status, 403);
    noStore(response);
  }
});

test("permission matrix and session response disclose no token or internal identifier", async () => {
  for (const [role, expected] of [
    ["viewer", ["cms:read"]],
    ["editor", ["cms:read", "content:write", "enquiries:read", "enquiries:write"]],
    ["super_admin", ["cms:read", "content:write", "enquiries:read", "enquiries:write", "administrators:manage", "content:delete"]],
  ]) {
    const auth = testAuth({ profile: { id: actorId, display_name: "Sample", role, is_active: true } });
    const response = await session(auth);
    assert.equal(response.status, 200);
    noStore(response);
    assert.deepEqual(await response.json(), { displayName: "Sample", role, permissions: expected });
    for (const permission of ["content:write", "enquiries:read", "enquiries:write", "administrators:manage", "content:delete"]) {
      assert.equal((await checkCmsAccess(auth, permission)).status, expected.includes(permission) ? 200 : 403);
    }
  }
});

test("provider failures fail closed rather than returning another user's data", async () => {
  for (const auth of [null, testAuth({ token: "unavailable" })]) {
    const response = await session(auth);
    assert.equal(response.status, 503);
    noStore(response);
  }
});

test("same-origin guard denies direct mutation and logout before touching auth", async () => {
  const auth = testAuth();
  for (const action of [
    (request) => login(request, { auth, origin }, () => true),
    (request) => logout(request, { auth, origin }),
    (request) => changeAdministrator(request, { auth, origin }),
  ]) {
    for (const request of [
      post({}, "https://another.example"),
      new Request(origin + "/api/admin", { method: "POST", body: new URLSearchParams() }),
    ]) {
      const response = await action(request);
      assert.equal(response.status, 403);
      noStore(response);
    }
  }
  assert.deepEqual(auth.calls, []);
});

test("login restricts redirects, denies inactive profile and throttles repeated attempts", async () => {
  for (const next of ["//example.test", "https://example.test", "/admin/%2f%2fexample.test",
    "/admin/../contact", "/admin/administrators?next=//example.test", "/contact", "/admin/administrators"]) {
    const auth = testAuth({ token: null });
    const response = await login(post({ ...credentials, next }), { auth, origin }, () => true);
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("Location"), next === "/admin/administrators" ? next : "/admin");
    noStore(response);
  }
  assert.equal(safeAdminPath(null), "/admin");
  const auth = testAuth({ token: null, profile: { id: actorId, role: "editor", is_active: false } });
  const denied = await login(post(credentials), { auth, origin }, () => true);
  assert.equal(denied.headers.get("Location"), "/admin/login?error=credentials");
  assert.equal(await auth.identify(), null);

  const allowLogin = createLoginLimiter();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const response = await login(post({ ...credentials, password: "wrong" }), { auth, origin }, allowLogin);
    assert.equal(response.status, 303);
  }
  assert.equal((await login(post(credentials), { auth, origin }, allowLogin)).status, 429);
  const oversized = await login(post({ ...credentials, password: "a".repeat(9000) }), { auth, origin }, allowLogin);
  assert.equal(oversized.status, 400);
});

test("authenticated logout invalidates the adapter session and protects the next API request", async () => {
  const auth = testAuth();
  const response = await logout(post(), { auth, origin });
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("Location"), "/admin/login");
  noStore(response);
  assert.equal((await session(auth)).status, 401);
});

test("direct administrator writes authorize live profiles and never forward a browser actor", async () => {
  const data = { id: targetId, role: "viewer", active: "false", revision: "1", actorId: targetId };
  for (const [role, expected] of [["viewer", 403], ["editor", 403], ["super_admin", 303]]) {
    const auth = testAuth({ profile: { id: actorId, role, is_active: true } });
    const response = await changeAdministrator(post(data), { auth, origin });
    assert.equal(response.status, expected);
    noStore(response);
    const changes = auth.calls.filter((call) => typeof call === "object");
    assert.deepEqual(changes, role === "super_admin" ? [{ id: targetId, role: "viewer", active: false, revision: 1 }] : []);
  }
  const anonymous = testAuth({ token: null });
  assert.equal((await changeAdministrator(post(data), { auth: anonymous, origin })).status, 401);
  const supervisor = testAuth({ profile: { id: actorId, role: "super_admin", is_active: true } });
  assert.equal((await changeAdministrator(post({ ...data, role: "owner" }), { auth: supervisor, origin })).status, 400);
});

test("login fails closed with 503 when durable rate limit env or provider is missing and never authenticates", async () => {
  const previous = {
    CMS_RATE_LIMIT_HMAC_SECRET: process.env.CMS_RATE_LIMIT_HMAC_SECRET,
    CMS_ADMIN_SERVICE_KEY: process.env.CMS_ADMIN_SERVICE_KEY,
    CMS_PUBLISH_SERVICE_KEY: process.env.CMS_PUBLISH_SERVICE_KEY,
    CMS_ENQUIRY_SERVICE_KEY: process.env.CMS_ENQUIRY_SERVICE_KEY,
  };
  try {
    delete process.env.CMS_RATE_LIMIT_HMAC_SECRET;
    delete process.env.CMS_ADMIN_SERVICE_KEY;
    delete process.env.CMS_PUBLISH_SERVICE_KEY;
    delete process.env.CMS_ENQUIRY_SERVICE_KEY;

    const auth = testAuth({
      profile: { id: actorId, role: "viewer", is_active: true },
      signInOk: true,
    });
    const missingEnvRes = await login(post({ email: "editor@example.test", password: "ValidPassword123!" }), { auth, origin });
    assert.equal(missingEnvRes.status, 503);
    assert.deepEqual(await missingEnvRes.json(), { error: "Service unavailable" });
    noStore(missingEnvRes);
    assert.equal(auth.calls.includes("signIn"), false);

    assert.equal((await login(post({ email: "editor@example.test", password: "ValidPassword123!" }), { auth, origin: null })).status, 503);
    assert.equal((await login(post({ email: "editor@example.test", password: "ValidPassword123!" }), { auth: null, origin })).status, 503);

    const throwingAuth = {
      ...testAuth({ profile: { id: actorId, role: "viewer", is_active: true } }),
      async signIn() { throw new Error("Supabase Auth unreachable"); },
    };
    const authOutageRes = await login(
      post({ email: "editor@example.test", password: "ValidPassword123!" }),
      { auth: throwingAuth, origin },
      () => true,
    );
    assert.equal(authOutageRes.status, 503);
    assert.deepEqual(await authOutageRes.json(), { error: "Service unavailable" });
  } finally {
    for (const [k, v] of Object.entries(previous)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test("password-only sessions enforce role permissions and revokeUserSessions targets pinned logout endpoint", async () => {
  const editor = testAuth({ profile: { id: actorId, role: "editor", is_active: true } });
  const viewer = testAuth({ profile: { id: actorId, role: "viewer", is_active: true } });
  const superAdmin = testAuth({ profile: { id: actorId, role: "super_admin", is_active: true } });

  assert.equal((await checkCmsAccess(viewer, "cms:read")).status, 200);
  assert.equal((await checkCmsAccess(viewer, "content:write")).status, 403);
  assert.equal((await checkCmsAccess(editor, "content:write")).status, 200);
  assert.equal((await checkCmsAccess(editor, "administrators:manage")).status, 403);
  assert.equal((await checkCmsAccess(superAdmin, "administrators:manage")).status, 200);

  const calls = [];
  const env = {
    CMS_ORIGIN: "http://127.0.0.1:3000",
    CMS_SUPABASE_URL: "https://ppiamjxkzgqrwjppuktt.supabase.co",
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key",
    CMS_ADMIN_SERVICE_KEY: "sb_secret_test_service_key",
  };
  const ok = await revokeUserSessions(targetId, {
    env,
    fetcher: async (url, init) => {
      calls.push({ url: String(url), method: init.method, redirect: init.redirect, apikey: init.headers.apikey });
      return new Response(null, { status: 204 });
    },
  });
  assert.equal(ok, true);
  assert.deepEqual(calls, [
    {
      url: `https://ppiamjxkzgqrwjppuktt.supabase.co/auth/v1/admin/users/${targetId}/logout`,
      method: "POST",
      redirect: "error",
      apikey: "sb_secret_test_service_key",
    },
  ]);
  assert.equal(await revokeUserSessions("not-a-uuid", { env }), false);
  assert.equal(
    await revokeUserSessions(targetId, {
      env,
      fetcher: async () => new Response(null, { status: 500 }),
    }),
    false,
  );
});

test("workspace navigation respects role permissions and omits empty sections", () => {
  const superAdminNav = buildWorkspaceNavigation({
    canReadEnquiries: true,
    canWriteContent: true,
    canManageAdministrators: true,
  });
  assert.deepEqual(superAdminNav.map((s) => s.label), ["Operations", "Content", "Release", "System"]);
  assert.deepEqual(
    superAdminNav.find((s) => s.label === "System")?.items.map((i) => i.href),
    ["/admin/administrators", "/admin/content/settings"],
  );

  const editorNav = buildWorkspaceNavigation({
    canReadEnquiries: true,
    canWriteContent: true,
    canManageAdministrators: false,
  });
  assert.deepEqual(editorNav.map((s) => s.label), ["Operations", "Content", "Release", "System"]);
  assert.deepEqual(
    editorNav.find((s) => s.label === "System")?.items.map((i) => i.href),
    ["/admin/content/settings"],
  );

  const viewerNav = buildWorkspaceNavigation({
    canReadEnquiries: false,
    canWriteContent: false,
    canManageAdministrators: false,
  });
  assert.deepEqual(viewerNav.map((s) => s.label), ["Operations", "Content"]);
  assert.equal(viewerNav.some((s) => s.label === "Release" || s.label === "System"), false);
  assert.deepEqual(
    viewerNav.flatMap((s) => s.items.map((i) => i.href)),
    ["/admin", "/admin/blog", "/admin/media"],
  );
});
