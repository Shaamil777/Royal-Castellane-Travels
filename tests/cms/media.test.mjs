import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { actorId, targetId, testAuth } from "./test-auth.mjs";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { writeMedia } = await import("../../lib/cms/media-http.ts");
const { contentRpcError, createContentRepository } = await import("../../lib/cms/content.ts");
const { mediaServer } = await import("../../lib/cms/media-server.ts");
const { cloudinaryStorage } = await import("../../lib/cms/media-storage.ts");
const { raster, mediaLimit, validateAlt } = await import("../../lib/cms/media-image.ts");
const { editorMedia, mediaField } = await import("../../lib/cms/media-choices.ts");
const { editorFields, saveWebsiteDraft } = await import("../../lib/cms/website-editor.ts");
const { parseWrite } = await import("../../lib/cms/content-validation.ts");

const origin = "http://localhost:3000";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAgkAAAAASUVORK5CYII=", "base64");
const assetId = "b".repeat(32);
const env = { CLOUDINARY_CLOUD_NAME: "fixture", CLOUDINARY_API_KEY: "synthetic-key", CLOUDINARY_API_SECRET: "synthetic-secret" };
const setup = (role = "editor", overrides = {}) => {
  const account = testAuth({ profile: { id: actorId, display_name: "Fixture", role, is_active: true } });
  const actions = [];
  const content = createContentRepository(account, async (name, args) => {
    actions.push([name, args]);
    const reply = overrides.rpc?.(args);
    return reply ?? { error: null, data: args.p_action === "budget" ? true : { id: targetId, revision: 0 } };
  });
  const server = async (action, actor, input = {}) => {
    const args = { p_action: action, p_actor_id: actor, p_permit: input.permit, p_values: input.values };
    actions.push(["cms_media_server", args]);
    const reply = overrides.rpc?.(args);
    if (reply?.error) throw contentRpcError(reply.error.code);
    return reply ? reply.data : action === "budget" ? actorId : { id: targetId, revision: 0 };
  };
  const auth = { ...account, content, server };
  return { auth, actions };
};

function fakeProvider(mode = "success", allowDeletion = () => true) {
  const requests = [];
  let saved;
  const storage = cloudinaryStorage(env, async (url, init) => {
    requests.push({ url, method: init.method });
    assert.equal(init.redirect, "error");
    if (mode === "failure") return new Response("internal " + env.CLOUDINARY_API_SECRET, { status: 401 });
    if (url.endsWith("/image/upload")) {
      const id = init.body.get("public_id");
      assert.match(id, /^royal-castellane\/[a-f0-9-]{36}$/);
      assert.equal(init.body.get("asset_folder"), "royal-castellane");
      const fields = ["asset_folder", "overwrite", "public_id", "timestamp"].map((name) => name + "=" + init.body.get(name));
      assert.equal(init.body.get("signature"), createHash("sha256").update(fields.join("&") + env.CLOUDINARY_API_SECRET).digest("hex"));
      assert.equal(init.body.get("api_key"), env.CLOUDINARY_API_KEY);
      saved = {
        asset_id: assetId, asset_folder: "royal-castellane", public_id: id, width: 1, height: 1, bytes: png.length,
        format: "png", resource_type: "image", type: "upload", version: 123,
        secure_url: "https://res.cloudinary.com/fixture/image/upload/v123/" + id + ".png",
      };
      if (mode === "malformed") return Response.json({ ...saved, secure_url: "https://example.test/" });
      if (mode === "bad-dimensions") return Response.json({ ...saved, width: 2 });
      if (mode === "wrong-folder") return Response.json({ ...saved, asset_folder: "archived/royal-castellane" });
      if (mode === "missing-folder") return Response.json({ ...saved, asset_folder: undefined });
      if (mode === "wrong-id") {
        const differentId = "royal-castellane/" + targetId;
        return Response.json({ ...saved, public_id: differentId, secure_url: saved.secure_url.replace(id, differentId) });
      }
      return Response.json({ ...saved, ignored: env.CLOUDINARY_API_SECRET });
    }
    if (url.endsWith("/resources/" + assetId)) return saved ? Response.json(saved) : new Response(null, { status: 404 });
    const endpoint = new URL(url);
    assert.ok(endpoint.pathname.endsWith("/resources"));
    assert.equal(init.method, "DELETE");
    assert.equal(endpoint.searchParams.get("asset_ids[]"), assetId);
    assert.equal(endpoint.searchParams.get("invalidate"), "true");
    if (!allowDeletion()) return new Response("sensitive provider failure", { status: 503 });
    saved = null;
    return Response.json({ deleted: { [assetId]: "deleted" } });
  });
  return { storage, requests };
}

function upload(auth, storage, { bytes = png, name = "holiday.png", alt = "A holiday image", from = origin, allow, server = auth.server } = {}) {
  const body = new FormData();
  body.set("file", new Blob([bytes], { type: "image/png" }), name);
  body.set("alt", alt);
  return writeMedia(new Request(origin + "/api/admin/media", { method: "POST", headers: { Origin: from }, body }),
    { auth, storage, server, origin }, allow ?? (() => true));
}

test("signed mocked Cloudinary upload and lookup/delete use server-side credentials and immutable identity", async () => {
  assert.equal(cloudinaryStorage({}), null);
  const { storage, requests } = fakeProvider();
  const { auth, actions } = setup();
  const response = await upload(auth, storage, { name: "..\\spring.png" });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { id: targetId, revision: 0 });
  assert.deepEqual(actions.map(([, args]) => args.p_action), ["budget", "register"]);
  assert.deepEqual(actions.map(([name]) => name), ["cms_media_server", "cms_media_server"]);
  assert.equal(actions[1][1].p_actor_id, actorId);
  assert.equal(actions[1][1].p_permit, actorId);
  const values = actions[1][1].p_values;
  assert.equal(values.filename, "spring.png");
  assert.equal(values.byte_size, png.length);
  assert.equal(values.asset_id, assetId);
  assert.ok(!JSON.stringify(actions).includes(env.CLOUDINARY_API_SECRET));
  assert.ok(!JSON.stringify(actions).includes(env.CLOUDINARY_API_KEY));
  await assert.rejects(storage.remove({ ...values, cloud_name: "different" }), /^Error: Image storage request failed$/);
  await storage.remove(values);
  assert.deepEqual(requests.map(({ method }) => method), ["POST", "GET", "DELETE", "GET"]);
});

test("viewer, off-origin and rate-limited uploads stop before storage and missing storage is explicit", async () => {
  const { storage, requests } = fakeProvider();
  const { auth } = setup();
  assert.equal((await upload(setup("viewer").auth, storage)).status, 403);
  assert.equal((await upload(auth, storage, { from: "null" })).status, 403);
  assert.equal((await upload(auth, storage, { allow: () => false })).status, 429);
  const limited = setup("editor", { rpc: () => ({ error: null, data: false }) });
  assert.equal((await upload(limited.auth, storage)).status, 429);
  const unavailable = await upload(auth, null);
  assert.equal(unavailable.status, 503);
  assert.match(await unavailable.text(), /not configured/);
  assert.equal((await upload(auth, storage, { server: null })).status, 503);
  assert.deepEqual(requests, []);
});

test("malformed images, executable formats, large files and invalid alt never reach storage", async () => {
  const { auth } = setup();
  const { storage, requests } = fakeProvider();
  assert.equal(raster(png).width, 1);
  for (const [expected, sample] of [["jpg", "/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAADAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAgT/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCSASi//9k="], ["webp", "UklGRiwAAABXRUJQVlA4ICAAAABwAQCdASoCAAMAAUAmJYwCdAFAAAD+73bUYsPDZaEAAA=="]]) {
    const result = raster(Buffer.from(sample, "base64"));
    assert.deepEqual([result.format, result.width, result.height], [expected, 2, 3]);
  }
  assert.equal(raster(png.subarray(0, -10)), null);
  assert.equal(raster(Buffer.concat([png, Buffer.from("trailing")])), null);
  assert.equal(validateAlt("<script>"), null);
  assert.equal(validateAlt("word\nword"), null);
  for (const options of [
    { bytes: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") },
    { bytes: Buffer.from("MZ executable") },
    { bytes: Buffer.alloc(mediaLimit + 1) },
    { alt: "<img src=x>" },
    { alt: "a".repeat(1001) },
  ]) assert.equal((await upload(auth, storage, options)).status, 400);
  assert.deepEqual(requests, []);
});

test("malformed responses, unexpected folders or public IDs, and upstream errors never register or delete an asset", async () => {
  for (const mode of ["malformed", "failure", "bad-dimensions", "wrong-folder", "missing-folder", "wrong-id"]) {
    const { auth, actions } = setup("super_admin");
    const { storage, requests } = fakeProvider(mode);
    const warnings = [];
    const warn = console.warn, error = console.error;
    console.warn = console.error = (...args) => warnings.push(args);
    let result;
    try { result = await upload(auth, storage); } finally { console.warn = warn; console.error = error; }
    assert.equal(result.status, 503, mode);
    assert.deepEqual(await result.json(), { code: "unavailable" });
    assert.deepEqual(actions.map(([, args]) => args.p_action), ["budget"]);
    assert.deepEqual(requests.map(({ method }) => method), ["POST"]);
    assert.deepEqual(warnings, []);
  }
});

test("super admin removal preserves reservation through provider and finalization failures", async () => {
  let allowDeletion = false;
  const { storage, requests } = fakeProvider("success", () => allowDeletion);
  const uploaded = await storage.upload(raster(png));
  const row = {
    id: targetId, state: "draft", revision: 4, url: uploaded.url, alt: "An image", width: 1, height: 1,
    created_at: "2026-12-05T00:00:00Z", filename: "holiday.png", format: "png", byte_size: png.length, deleting: false, used: false,
  };
  let used = true;
  let finishUnavailable = true;
  const rpc = ({ p_action }) => p_action === "finish" && finishUnavailable ? { error: { code: "fixture_unavailable" } } : ({ error: null, data: p_action === "list" ? [row] : p_action === "usage" ?
    (used ? [{ record_id: actorId, resource: "articles", slot: "featured_media_id", state: "published", label: "Article" }] : []) :
    p_action === "reserve" ? { ...uploaded, id: targetId, revision: 5 } : { id: targetId, revision: 5, deleted: true } });
  const { auth, actions } = setup("super_admin", { rpc });
  const remove = (auth, revision) => writeMedia(new Request(origin + "/api/admin/media", {
    method: "POST", headers: { Origin: origin }, body: new URLSearchParams({ kind: "delete", id: targetId, revision: String(revision) }),
  }), { origin, auth, storage, server: auth.server });
  assert.equal((await remove(setup().auth, 4)).status, 403);
  assert.equal((await remove(auth, 3)).status, 409);
  assert.equal((await remove(auth, 4)).status, 409);
  assert.deepEqual(requests.map(({ method }) => method), ["POST"]);
  used = false;
  assert.equal((await remove(auth, 4)).status, 503);
  assert.deepEqual(actions.slice(-3).map(([, { p_action }]) => p_action), ["list", "usage", "reserve"]);
  assert.equal(actions.some(([, { p_action }]) => p_action === "finish"), false);
  row.revision = 5;
  row.deleting = true;
  allowDeletion = true;
  assert.equal((await remove(auth, 5)).status, 503);
  assert.deepEqual(actions.slice(-4).map(([, { p_action }]) => p_action), ["list", "usage", "reserve", "finish"]);
  finishUnavailable = false;
  assert.deepEqual(await (await remove(auth, 5)).json(), { id: targetId, revision: 5, deleted: true });
  assert.deepEqual(actions.slice(-4).map(([, { p_action }]) => p_action), ["list", "usage", "reserve", "finish"]);
  assert.deepEqual(requests.map(({ method }) => method), ["POST", "GET", "DELETE", "GET", "DELETE", "GET", "GET"]);
});

test("shared picker preserves the actual seeded asset URL and website draft saves only changed media fields", async () => {
  const timestamp = "2026-12-05T00:00:00Z";
  const existing = "/assets/images/blog/kerala.webp";
  const asset = {
    ...parseWrite("media", { asset_key: "kerala", url: existing, alt: "Backwaters", width: 50, height: 50, position: 0, visible: true }),
    id: targetId, state: "published", revision: 0, created_at: timestamp, updated_at: timestamp,
  };
  const page = {
    ...parseWrite("pages", { page_key: "home", title: "Original title", social_media_id: targetId, position: 0, visible: true }),
    id: actorId, state: "draft", revision: 1, created_at: timestamp, updated_at: timestamp,
  };
  let saved;
  const repository = {
    async list(resource, state, options) {
      if (resource === "media") return state === "published" ? [asset] : [];
      assert.equal(options.id, actorId);
      return [page];
    },
    async save(resource, values, revision) {
      saved = values;
      assert.equal(resource, "pages");
      assert.deepEqual(revision, { id: actorId, revision: 1 });
      return { revision: 2 };
    },
  };
  const field = editorFields("page", "home", false).find(({ key }) => key === "hero_media_id");
  assert.deepEqual(mediaField(field, await editorMedia(repository)).options[0], {
    value: targetId,
    label: "Backwaters (published)",
    preview: existing,
    alt: "Backwaters",
    state: "published",
    format: "webp",
    width: 50,
    height: 50,
    assetKey: "kerala",
    focalX: null,
    focalY: null,
  });
  assert.equal(await saveWebsiteDraft(repository, "home", new URLSearchParams({
    kind: "page", id: actorId, revision: "1", hero_media_id: targetId,
  })), 2);
  assert.equal(saved.hero_media_id, targetId);
  assert.equal(saved.social_media_id, targetId);
  assert.equal(saved.title, "Original title");
  assert.equal(asset.url, existing);
});

test("provider RPC transport pins the development host, rejects redirects, and requires a server key", async () => {
  const developmentOrigin = "https://ppiamjxkzgqrwjppuktt.supabase.co";
  const fixture = {
    CMS_ORIGIN: origin, CMS_SUPABASE_URL: developmentOrigin,
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    CMS_MEDIA_SERVICE_KEY: "sb_secret_fixture_only",
  };
  const previous = Object.fromEntries(Object.keys(fixture).map((name) => [name, process.env[name]]));
  try {
    Object.assign(process.env, fixture);
    const server = mediaServer(async (url, request) => {
      assert.equal(url.href, developmentOrigin + "/rest/v1/rpc/cms_media_server");
      assert.equal(request.method, "POST");
      assert.equal(request.redirect, "error");
      assert.deepEqual(request.headers, { apikey: fixture.CMS_MEDIA_SERVICE_KEY, "Content-Type": "application/json" });
      assert.deepEqual(JSON.parse(request.body), {
        p_action: "register", p_actor_id: actorId, p_id: null, p_revision: null, p_values: { alt: "Image" }, p_permit: targetId,
      });
      return Response.json({ code: "42501", message: fixture.CMS_MEDIA_SERVICE_KEY }, { status: 403 });
    });
    await assert.rejects(server("register", actorId, { permit: targetId, values: { alt: "Image" } }),
      (error) => error.code === "forbidden" && !String(error).includes(fixture.CMS_MEDIA_SERVICE_KEY));

    process.env.CMS_SUPABASE_URL = developmentOrigin + "/";
    let attemptedRequests = 0;
    const redirecting = mediaServer(async (url, request) => {
      attemptedRequests++;
      assert.equal(url.origin, developmentOrigin);
      assert.equal(request.redirect, "error");
      return Response.redirect("https://other-project.supabase.co", 307);
    });
    await assert.rejects(redirecting("budget", actorId), (error) => error.code === "unavailable");

    for (const url of [
      "https://169.254.169.254",
      "https://10.0.0.1",
      "https://" + new URL(developmentOrigin).hostname + "@other-project.supabase.co",
      developmentOrigin.replace("https:", "http:"),
      developmentOrigin + ":444",
      developmentOrigin + "/rest/v1",
      developmentOrigin + "?unexpected=1",
      "not a URL",
    ]) {
      process.env.CMS_SUPABASE_URL = url;
      assert.equal(mediaServer(async () => { attemptedRequests++; }), null, url);
    }
    delete process.env.CMS_SUPABASE_URL;
    assert.equal(mediaServer(), null);
    assert.equal(attemptedRequests, 1);

    process.env.CMS_SUPABASE_URL = developmentOrigin;
    delete process.env.CMS_MEDIA_SERVICE_KEY;
    assert.equal(mediaServer(), null);
    process.env.CMS_MEDIA_SERVICE_KEY = fixture.CMS_SUPABASE_PUBLISHABLE_KEY;
    assert.equal(mediaServer(), null);
  } finally {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  }
});

test("pending migration separates user RPCs and restricts server execution and permits", () => {
  const baseline = readFileSync(new URL("../../supabase/migrations/20261205050000_cms_media_library.sql", import.meta.url), "utf8");
  assert.doesNotMatch(baseline, /GRANT EXECUTE ON FUNCTION public\.cms_media\(/);
  const sql = readFileSync(new URL("../../supabase/migrations/20261205060000_cms_media_rpc_hardening.sql", import.meta.url), "utf8");
  const client = sql.slice(sql.indexOf("CREATE OR REPLACE FUNCTION cms_rpc_private.cms_media("),
    sql.indexOf("CREATE OR REPLACE FUNCTION cms_rpc_private.cms_content_save("));
  assert.match(client, /p_action IS DISTINCT FROM 'edit'[\s\S]*?ERRCODE = '42501'/);
  assert.doesNotMatch(client, /p_action = '(budget|register|reserve|finish)'/);
  assert.equal([...sql.matchAll(/IF p_resource = 'media' THEN/g)].length, 2);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.cms_media_server\([^;]*?FROM PUBLIC, anon, authenticated, service_role;/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.cms_media_server\([^;]*?TO service_role;/);
  assert.match(sql, /auth\.jwt\(\)->>'role'\) IS DISTINCT FROM 'service_role'/);
  assert.match(sql, /DELETE FROM cms_private\.media_upload_permits\s+WHERE id = p_permit AND actor_id = p_actor_id AND expires_at > statement_timestamp\(\)/);
});

test("P3 focal point editing, clear, validation, and enriched media choices", async () => {
  const { auth, actions } = setup("editor");
  const saveFocal = await writeMedia(new Request(origin + "/api/admin/media", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ kind: "edit", id: targetId, revision: "0", focal_x: "25", focal_y: "75" }),
  }), { origin, auth, storage: null, server: auth.server });
  assert.equal(saveFocal.status, 200);
  assert.deepEqual(actions.at(-1), ["cms_media", {
    p_action: "edit", p_id: targetId, p_revision: 0, p_values: { focal_x: 25, focal_y: 75 },
  }]);

  const clearFocal = await writeMedia(new Request(origin + "/api/admin/media", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ kind: "edit", id: targetId, revision: "1", clear_focal: "1" }),
  }), { origin, auth, storage: null, server: auth.server });
  assert.equal(clearFocal.status, 200);
  assert.deepEqual(actions.at(-1), ["cms_media", {
    p_action: "edit", p_id: targetId, p_revision: 1, p_values: { focal_x: null, focal_y: null },
  }]);

  const partial = await writeMedia(new Request(origin + "/api/admin/media", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ kind: "edit", id: targetId, revision: "0", focal_x: "40" }),
  }), { origin, auth, storage: null, server: auth.server });
  assert.equal(partial.status, 400);

  const outOfRange = await writeMedia(new Request(origin + "/api/admin/media", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ kind: "edit", id: targetId, revision: "0", focal_x: "101", focal_y: "50" }),
  }), { origin, auth, storage: null, server: auth.server });
  assert.equal(outOfRange.status, 400);

  const enriched = mediaField({ key: "hero_media_id", label: "Hero", type: "media" }, [{
    id: targetId, state: "draft", revision: 0, asset_key: "hero-kerala",
    url: "https://res.cloudinary.com/fixture/image/upload/v1/royal-castellane/hero.webp",
    alt: "Kerala backwaters", width: 1200, height: 800, focal_x: 30, focal_y: 40,
    visible: true, position: 0, created_at: "2026-12-08T00:00:00Z", updated_at: "2026-12-08T00:00:00Z",
  }]);
  assert.equal(enriched.options?.[0]?.format, "webp");
  assert.equal(enriched.options?.[0]?.focalX, 30);
  assert.equal(enriched.options?.[0]?.focalY, 40);
  assert.equal(enriched.options?.[0]?.state, "draft");

  const p3Sql = readFileSync(new URL("../../supabase/migrations/20261208070000_cms_media_focal_and_state.sql", import.meta.url), "utf8");
  assert.match(p3Sql, /wanted_state NOT IN \('', 'draft', 'published'\)/);
  assert.match(p3Sql, /IF has_fx <> has_fy THEN/);
});

test("P3 gallery section_item delete requires content:delete permission", async () => {
  const { writeWebsiteDraft } = await import("../../lib/cms/website-editor-http.ts");
  const editorSetup = setup("editor");
  const editorRes = await writeWebsiteDraft(new Request(origin + "/api/admin/content/home", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ kind: "delete", id: targetId, revision: "0" }),
  }), "home", { origin, auth: editorSetup.auth });
  assert.equal(editorRes.status, 403);

  const superSetup = setup("super_admin");
  const superRes = await writeWebsiteDraft(new Request(origin + "/api/admin/content/home", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ kind: "delete", id: targetId, revision: "0" }),
  }), "home", { origin, auth: superSetup.auth });
  assert.equal(superRes.status, 200);
  assert.deepEqual(superSetup.actions.at(-1), ["cms_content_delete", {
    p_resource: "section_items", p_id: targetId, p_expected_revision: 0,
  }]);
});
