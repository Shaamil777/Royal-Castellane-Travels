import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { registerHooks } from "node:module";
import test from "node:test";
import { serveSnapshotStorage, snapshotBucket } from "./snapshot-storage-fixture.mjs";

// Provide a request-scoped cookie jar for next/headers in Node unit tests.
const activeCookies = new Map();
globalThis.__rcTestCookieStore = {
  getAll() {
    return [...activeCookies.entries()].map(([name, value]) => ({ name, value }));
  },
  set(name, value, options) {
    if (options?.maxAge === 0 || value === "") activeCookies.delete(name);
    else activeCookies.set(name, value);
  },
};

const cacheEvents = [];
globalThis.__rcTestCache = {
  failRevalidate: false,
  revalidateTag(tag, profile) {
    if (this.failRevalidate) throw new Error("cache handler unavailable");
    cacheEvents.push({ fn: "revalidateTag", tag, profile });
  },
  revalidatePath(path, type) {
    if (this.failRevalidate) throw new Error("cache handler unavailable");
    cacheEvents.push({ fn: "revalidatePath", path, type });
  },
};

const nextHeadersStub = `data:text/javascript,export async function cookies() { return globalThis.__rcTestCookieStore; }`;
const nextNavigationStub = `data:text/javascript,export function redirect(url) { throw new Error("Unexpected redirect: " + url); }`;
const nextCacheStub = `data:text/javascript,export function revalidateTag(t, p) { return globalThis.__rcTestCache.revalidateTag(t, p); } export function revalidatePath(p, t) { return globalThis.__rcTestCache.revalidatePath(p, t); }`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") {
      return nextResolve(nextHeadersStub, context);
    }
    if (specifier === "next/navigation") {
      return nextResolve(nextNavigationStub, context);
    }
    if (specifier === "next/cache") {
      return nextResolve(nextCacheStub, context);
    }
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

const { GET: getPublishRoute, POST: postPublishRoute } = await import(
  "../../app/(cms)/api/admin/publish/route.ts"
);
const { POST: postRollbackRoute } = await import(
  "../../app/(cms)/api/admin/publish/rollback/route.ts"
);
const { parseWrite } = await import("../../lib/cms/content-validation.ts");

const ids = {
  super_admin: "9b100000-0000-4000-8000-000000000001",
  editor: "9b100000-0000-4000-8000-000000000002",
  viewer: "9b100000-0000-4000-8000-000000000003",
  inactive: "9b100000-0000-4000-8000-000000000004",
};

const makeUuid = (n) => "9b200000-0000-4000-8000-" + String(n).padStart(12, "0");
const timestamp = "2026-12-07T08:00:00Z";
const publishableKey = "sb_publishable_route_test_key";
const publishServiceKey = "sb_secret_route_test_publish_key";
const storageKey = "sb_secret_route_test_storage_key";

function makeJwt(sub, role = "authenticated", amr = [{ method: "password" }], aal = "aal2") {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub, role, amr, aal, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  return `${header}.${payload}.sig`;
}

function setSessionCookie(sub, role = "authenticated", amr = [{ method: "password" }], aal = "aal2") {
  activeCookies.clear();
  if (sub) {
    const jwt = makeJwt(sub, role, amr, aal);
    const session = {
      access_token: jwt,
      refresh_token: "rt",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      token_type: "bearer",
      user: { id: sub, email: "admin@example.test" },
    };
    const sessionValue = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
    activeCookies.set("cms-session", sessionValue);
  }
}

function makePublishedRow(resource, serial, values, revision = 0) {
  const fields = parseWrite(resource, { position: 0, visible: true, ...values });
  assert.ok(fields);
  return {
    ...fields,
    id: makeUuid(serial),
    state: "published",
    revision,
    created_at: timestamp,
    updated_at: timestamp,
  };
}

function createLoopbackBackend() {
  const category = makePublishedRow("categories", 1, { slug: "kerala", label: "Kerala" });
  const article = makePublishedRow(
    "articles",
    2,
    {
      slug: "kerala-route-test",
      title: "Kerala Route Test",
      excerpt: "Published excerpt.",
      category_id: category.id,
      featured: true,
      published_on: "2026-12-01",
    },
    3,
  );
  const contentByResource = {
    categories: [category],
    articles: [article],
  };

  const profiles = new Map([
    [ids.super_admin, { id: ids.super_admin, display_name: "Super", role: "super_admin", is_active: true }],
    [ids.editor, { id: ids.editor, display_name: "Editor", role: "editor", is_active: true }],
    [ids.viewer, { id: ids.viewer, display_name: "Viewer", role: "viewer", is_active: true }],
    [ids.inactive, { id: ids.inactive, display_name: "Inactive", role: "editor", is_active: false }],
  ]);

  let snapshotSeq = 10;
  const snapshots = new Map();
  const storageFiles = new Map();
  const calls = [];
  const state = {
    failPublishRpc: null,
    failRollbackRpc: null,
    failDbRead: false,
    failStoragePut: false,
    corruptStorageGet: false,
  };

  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const bodyText = Buffer.concat(chunks).toString("utf8");
      const url = new URL(req.url, "http://127.0.0.1");
      const sendJson = (status, data) => {
        const json = JSON.stringify(data);
        res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(json) });
        res.end(json);
      };

      if (serveSnapshotStorage(req, res, url.pathname, bodyText, {
        files: storageFiles,
        credential: storageKey,
        beforeRequest(method, key) {
          calls.push({ service: "storage", method, key });
          return !(method === "POST" && key !== "active-version.json" && state.failStoragePut);
        },
        read: (key, body) => body !== undefined && state.corruptStorageGet ? body + "!" : body,
      })) return;

      // Auth endpoint
      if (url.pathname === "/auth/v1/user") {
        const token = req.headers.authorization?.slice(7) ?? "";
        const payloadPart = token.split(".")[1];
        if (!payloadPart) return sendJson(401, { code: "bad_jwt" });
        const claims = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
        if (!claims?.sub || !profiles.has(claims.sub)) return sendJson(401, { code: "user_not_found" });
        return sendJson(200, { id: claims.sub, email: "admin@example.test" });
      }

      // PostgREST admin_profiles
      if (url.pathname === "/rest/v1/admin_profiles") {
        const idEq = url.searchParams.get("id")?.replace(/^eq\./, "");
        const profile = profiles.get(idEq) ?? null;
        if (req.headers.accept?.includes("vnd.pgrst.object+json")) {
          return profile ? sendJson(200, profile) : sendJson(406, { code: "PGRST116" });
        }
        return sendJson(200, profile ? [profile] : []);
      }

      // PostgREST cms_content_list
      if (url.pathname === "/rest/v1/rpc/cms_content_list") {
        const args = JSON.parse(bodyText);
        const rows = args.p_state === "published" ? (contentByResource[args.p_resource] ?? []) : [];
        return sendJson(200, rows.slice(args.p_offset, args.p_offset + args.p_limit));
      }

      // PostgREST snapshot_versions (service_role)
      if (url.pathname === "/rest/v1/snapshot_versions") {
        assert.equal(req.headers.apikey, publishServiceKey);
        if (state.failDbRead) {
          return sendJson(500, { code: "XX000", message: "db secret " + publishServiceKey });
        }
        const statusFilter = url.searchParams.get("status")?.replace(/^eq\./, "");
        const idFilter = url.searchParams.get("id")?.replace(/^eq\./, "");
        const keyFilter = url.searchParams.get("snapshot_key")?.replace(/^eq\./, "");
        if (req.method === "PATCH") {
          const row = snapshots.get(idFilter);
          if (row) row.cache_artifact_written = JSON.parse(bodyText).cache_artifact_written;
          res.writeHead(204).end();
          return;
        }
        let rows = [...snapshots.values()];
        if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
        if (idFilter) rows = rows.filter((r) => r.id === idFilter);
        if (keyFilter) rows = rows.filter((r) => r.snapshot_key === keyFilter);
        rows.sort((a, b) => b.published_at.localeCompare(a.published_at));
        const limit = Number(url.searchParams.get("limit") ?? 25);
        return sendJson(200, rows.slice(0, limit));
      }

      // PostgREST cms.publish_snapshot
      if (url.pathname === "/rest/v1/rpc/publish_snapshot") {
        assert.equal(req.headers.apikey, publishServiceKey);
        assert.equal(req.headers["content-profile"], "cms");
        const args = JSON.parse(bodyText);
        calls.push({ service: "db", rpc: "publish_snapshot", args });
        if (state.failPublishRpc) {
          return sendJson(409, { code: state.failPublishRpc, message: "internal " + publishServiceKey });
        }
        const current = [...snapshots.values()].find((r) => r.status === "active") ?? null;
        if (args.p_expected_active_snapshot_id !== (current?.id ?? null)) {
          return sendJson(409, { code: "P0001" });
        }
        if (current) {
          current.status = "superseded";
          current.deactivated_at = timestamp;
        }
        const id = makeUuid(++snapshotSeq);
        snapshots.set(id, {
          id,
          snapshot_key: args.p_snapshot_key,
          snapshot_hash: args.p_snapshot_hash,
          schema_version: args.p_schema_version,
          status: "active",
          published_by: args.p_actor_id,
          change_summary: args.p_change_summary,
          published_at: new Date(Date.UTC(2026, 11, 7, 8, snapshotSeq, 0)).toISOString(),
          activated_at: timestamp,
          deactivated_at: null,
          cache_artifact_written: false,
          created_at: timestamp,
        });
        return sendJson(200, { new_snapshot_id: id, superseded_id: current?.id ?? null });
      }

      // PostgREST cms.rollback_snapshot
      if (url.pathname === "/rest/v1/rpc/rollback_snapshot") {
        assert.equal(req.headers.apikey, publishServiceKey);
        assert.equal(req.headers["content-profile"], "cms");
        const args = JSON.parse(bodyText);
        calls.push({ service: "db", rpc: "rollback_snapshot", args });
        if (state.failRollbackRpc) {
          return sendJson(404, { code: state.failRollbackRpc, message: "internal " + publishServiceKey });
        }
        const current = [...snapshots.values()].find((r) => r.status === "active") ?? null;
        if (args.p_expected_active_snapshot_id !== (current?.id ?? null)) {
          return sendJson(409, { code: "P0001" });
        }
        const target = snapshots.get(args.p_target_snapshot_id);
        if (!target) return sendJson(404, { code: "P0008" });
        if (target.status !== "superseded" && target.status !== "rolled_back") {
          return sendJson(409, { code: "P0009" });
        }
        if (current) {
          current.status = "rolled_back";
          current.deactivated_at = timestamp;
        }
        target.status = "active";
        target.activated_at = timestamp;
        target.deactivated_at = null;
        return sendJson(200, { restored_snapshot_id: target.id, replaced_snapshot_id: current?.id ?? null });
      }

      sendJson(404, { error: "Unhandled route " + url.pathname });
    });
  });

  return {
    server,
    article,
    snapshots,
    storageFiles,
    calls,
    state,
  };
}

test("Next.js publish and rollback API routes enforce auth, roles, origin, revisions, integrity, and safe responses", async (t) => {
  const backend = createLoopbackBackend();
  await new Promise((ok) => backend.server.listen(0, "127.0.0.1", ok));
  const port = backend.server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const cmsOrigin = "http://127.0.0.1:3000";

  const envPatch = {
    CMS_ORIGIN: cmsOrigin,
    CMS_SUPABASE_URL: baseUrl,
    CMS_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    CMS_PUBLISH_SERVICE_KEY: publishServiceKey,
    CMS_SNAPSHOT_STORAGE_BUCKET: snapshotBucket,
    CMS_SNAPSHOT_STORAGE_KEY: storageKey,
  };
  const previousEnv = Object.fromEntries(Object.keys(envPatch).map((k) => [k, process.env[k]]));
  Object.assign(process.env, envPatch);

  t.after(async () => {
    activeCookies.clear();
    cacheEvents.length = 0;
    globalThis.__rcTestCache.failRevalidate = false;
    for (const [k, v] of Object.entries(previousEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await new Promise((ok) => backend.server.close(ok));
  });

  const postPublish = (body, originHeader = cmsOrigin) =>
    postPublishRoute(
      new Request(cmsOrigin + "/api/admin/publish", {
        method: "POST",
        headers: originHeader === null ? {} : { Origin: originHeader },
        body: new URLSearchParams(body),
      }),
    );

  const postRollback = (body, originHeader = cmsOrigin) =>
    postRollbackRoute(
      new Request(cmsOrigin + "/api/admin/publish/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(originHeader === null ? {} : { Origin: originHeader }) },
        body: JSON.stringify(body),
      }),
    );

  const assertSafeResponse = async (res, expectedStatus) => {
    assert.equal(res.status, expectedStatus);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    const text = await res.text();
    assert.equal(text.includes(publishServiceKey), false);
    assert.equal(text.includes(storageKey), false);
    return JSON.parse(text);
  };

  // 1. Unauthenticated requests -> 401
  setSessionCookie(null);
  await assertSafeResponse(await getPublishRoute(), 401);
  await assertSafeResponse(await postPublish({ changeSummary: "Anon" }), 401);
  await assertSafeResponse(await postRollback({ targetSnapshotId: makeUuid(99) }), 401);

  // 2. Inactive admin -> 403
  setSessionCookie(ids.inactive);
  await assertSafeResponse(await getPublishRoute(), 403);
  await assertSafeResponse(await postPublish({ changeSummary: "Inactive" }), 403);
  await assertSafeResponse(await postRollback({ targetSnapshotId: makeUuid(99) }), 403);

  // 3. Viewer can GET activeSnapshot only (no history), cannot POST publish or rollback
  setSessionCookie(ids.viewer);
  const viewerState = await assertSafeResponse(await getPublishRoute(), 200);
  assert.equal(viewerState.activeSnapshot, null);
  assert.equal(Object.hasOwn(viewerState, "history"), false);
  await assertSafeResponse(await postPublish({ changeSummary: "Viewer" }), 403);
  await assertSafeResponse(await postRollback({ targetSnapshotId: makeUuid(99) }), 403);

  // 4. Editor publishes first snapshot via POST /api/admin/publish
  cacheEvents.length = 0;
  setSessionCookie(ids.editor);
  const pub1 = await assertSafeResponse(
    await postPublish({
      changeSummary: "First route release",
      expectedActiveSnapshotId: "",
      expectedRevisions: JSON.stringify({ [backend.article.id]: backend.article.revision }),
    }),
    200,
  );
  assert.equal(pub1.supersededId, null);
  assert.equal(pub1.revalidated, true);
  assert.deepEqual(cacheEvents, [
    { fn: "revalidateTag", tag: "snapshot", profile: { expire: 0 } },
    { fn: "revalidatePath", path: "/", type: "layout" },
    { fn: "revalidatePath", path: "/about", type: "page" },
    { fn: "revalidatePath", path: "/contact", type: "page" },
    { fn: "revalidatePath", path: "/blog", type: "page" },
    { fn: "revalidatePath", path: "/blog/[slug]", type: "page" },
  ]);
  assert.ok(backend.storageFiles.has(pub1.snapshotKey));
  assert.ok(backend.storageFiles.has("active-version.json"));

  // 5. Super Admin publishes second snapshot, then GETs full state + history
  cacheEvents.length = 0;
  setSessionCookie(ids.super_admin);
  const pub2 = await assertSafeResponse(
    await postPublish({
      changeSummary: "Second route release",
      expectedActiveSnapshotId: pub1.snapshotId,
    }),
    200,
  );
  assert.equal(pub2.supersededId, pub1.snapshotId);
  assert.equal(pub2.revalidated, true);
  assert.equal(cacheEvents.length, 6);

  const adminState = await assertSafeResponse(await getPublishRoute(), 200);
  assert.equal(adminState.activeSnapshot.id, pub2.snapshotId);
  assert.equal(adminState.history.length, 2);

  // 6. Origin/CSRF protection on both POST routes (never revalidates)
  cacheEvents.length = 0;
  await assertSafeResponse(await postPublish({ changeSummary: "CSRF" }, "https://foreign.example"), 403);
  await assertSafeResponse(await postPublish({ changeSummary: "Missing origin" }, null), 403);
  await assertSafeResponse(await postRollback({ targetSnapshotId: pub1.snapshotId }, "null"), 403);
  assert.equal(cacheEvents.length, 0);

  // 7. Validation errors -> 400 (never revalidates)
  await assertSafeResponse(await postPublish({ changeSummary: "<script>bad</script>" }), 400);
  await assertSafeResponse(await postPublish({ actorId: ids.viewer }), 400);
  await assertSafeResponse(await postRollback({ targetSnapshotId: "not-a-uuid" }), 400);
  assert.equal(cacheEvents.length, 0);

  // 8. Stale revision / active snapshot conflicts -> 409 (never revalidates)
  await assertSafeResponse(await postPublish({ expectedActiveSnapshotId: pub1.snapshotId }), 409);
  await assertSafeResponse(
    await postPublish({ expectedRevisions: JSON.stringify({ [backend.article.id]: 0 }) }),
    409,
  );
  assert.equal(cacheEvents.length, 0);

  // 9. Missing snapshot & missing storage artifact on rollback -> 404 (never revalidates)
  await assertSafeResponse(await postRollback({ targetSnapshotId: makeUuid(999) }), 404);
  const savedPayload = backend.storageFiles.get(pub1.snapshotKey);
  backend.storageFiles.delete(pub1.snapshotKey);
  await assertSafeResponse(await postRollback({ targetSnapshotId: pub1.snapshotId }), 404);
  backend.storageFiles.set(pub1.snapshotKey, savedPayload);
  assert.equal(cacheEvents.length, 0);

  // 10. Successful rollback by Editor via POST /api/admin/publish/rollback
  setSessionCookie(ids.editor);
  const rb1 = await assertSafeResponse(
    await postRollback({
      targetSnapshotId: pub1.snapshotId,
      changeSummary: "Rollback via route",
      expectedActiveSnapshotId: pub2.snapshotId,
    }),
    200,
  );
  assert.equal(rb1.restoredSnapshotId, pub1.snapshotId);
  assert.equal(rb1.replacedSnapshotId, pub2.snapshotId);
  assert.equal(rb1.revalidated, true);
  assert.deepEqual(cacheEvents, [
    { fn: "revalidateTag", tag: "snapshot", profile: { expire: 0 } },
    { fn: "revalidatePath", path: "/", type: "layout" },
    { fn: "revalidatePath", path: "/about", type: "page" },
    { fn: "revalidatePath", path: "/contact", type: "page" },
    { fn: "revalidatePath", path: "/blog", type: "page" },
    { fn: "revalidatePath", path: "/blog/[slug]", type: "page" },
  ]);

  // 11. Upstream DB conflict / storage failure / DB read failure -> safe 409 / 503 (never revalidates)
  cacheEvents.length = 0;
  const filesBeforeConflict = new Map(backend.storageFiles);
  backend.state.failPublishRpc = "P0001";
  await assertSafeResponse(await postPublish({ changeSummary: "Database conflict after preflight" }), 409);
  backend.state.failPublishRpc = null;
  const conflictedCall = backend.calls.findLast((call) => call.rpc === "publish_snapshot");
  assert.equal(conflictedCall.args.p_expected_active_snapshot_id, pub1.snapshotId);
  assert.ok(!filesBeforeConflict.has(conflictedCall.args.p_snapshot_key));
  assert.deepEqual(backend.storageFiles, filesBeforeConflict);

  backend.state.failStoragePut = true;
  await assertSafeResponse(await postPublish({ changeSummary: "Storage fail" }), 503);
  backend.state.failStoragePut = false;

  backend.state.corruptStorageGet = true;
  await assertSafeResponse(await postPublish({ changeSummary: "Hash fail" }), 503);
  backend.state.corruptStorageGet = false;

  backend.state.failDbRead = true;
  await assertSafeResponse(await getPublishRoute(), 503);
  backend.state.failDbRead = false;
  assert.equal(cacheEvents.length, 0);

  // 12. Post-commit revalidation failure does not misrepresent successful DB publish or rollback
  globalThis.__rcTestCache.failRevalidate = true;
  const pub3 = await assertSafeResponse(
    await postPublish({ changeSummary: "Publish despite revalidation error" }),
    200,
  );
  assert.equal(pub3.revalidated, false);
  assert.equal(backend.snapshots.get(pub3.snapshotId).status, "active");

  const rb2 = await assertSafeResponse(
    await postRollback({ targetSnapshotId: pub1.snapshotId, changeSummary: "Rollback despite revalidation error" }),
    200,
  );
  assert.equal(rb2.revalidated, false);
  assert.equal(backend.snapshots.get(pub1.snapshotId).status, "active");
  globalThis.__rcTestCache.failRevalidate = false;

  // 13. Missing server credentials fail closed with 503
  delete process.env.CMS_PUBLISH_SERVICE_KEY;
  await assertSafeResponse(await postPublish({ changeSummary: "No key" }), 503);
  await assertSafeResponse(await postRollback({ targetSnapshotId: pub2.snapshotId }), 503);
});
