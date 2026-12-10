import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { actorId, targetId, testAuth } from "./test-auth.mjs";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (source.protocol === "file:" && existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { createContentRepository } = await import("../../lib/cms/content.ts");
const { parseWrite } = await import("../../lib/cms/content-validation.ts");
const {
  ACTIVE_VERSION_POINTER_KEY,
  assemblePublishedSnapshot,
  CURRENT_SCHEMA_VERSION,
  createPublishServer,
  createSnapshotStorage,
  MAX_SNAPSHOT_BYTES,
  PublishError,
  publishRpcError,
  publishSnapshot,
  rollbackSnapshot,
  unpublishSnapshot,
  validateSnapshotPayload,
} = await import("../../lib/cms/publish.ts");
const {
  handlePublishRequest,
  publishContent,
  readPublishState,
  rollbackContent,
  unpublishContent,
} = await import("../../lib/cms/publish-http.ts");

const origin = "http://127.0.0.1:3000";
const makeId = (serial) => "9a100000-0000-4000-8000-" + String(serial).padStart(12, "0");
const timestamp = "2026-12-06T10:00:00Z";

function makeRow(resource, serial, values, overrides = {}) {
  const fields = parseWrite(resource, { position: 0, visible: true, ...values });
  assert.ok(fields, `Invalid fixture for ${resource}`);
  return {
    ...fields,
    id: makeId(serial),
    state: "published",
    revision: 0,
    created_at: timestamp,
    updated_at: timestamp,
    ...overrides,
  };
}

function defaultPublishedDataset() {
  const mediaVisible = makeRow("media", 1, {
    asset_key: "kerala-cover",
    url: "/assets/images/blog/kerala.webp",
    alt: "Kerala backwaters",
    width: 1200,
    height: 800,
  });
  const mediaHidden = makeRow("media", 2, {
    asset_key: "hidden-media",
    url: "/assets/images/blog/hidden.webp",
    alt: "Hidden asset",
    width: 800,
    height: 600,
    visible: false,
  });
  const category = makeRow("categories", 3, { slug: "kerala", label: "Kerala" });
  const hiddenCategory = makeRow("categories", 4, { slug: "internal", label: "Internal", visible: false });
  const article = makeRow("articles", 5, {
    slug: "kerala-guide",
    title: "Kerala Guide",
    excerpt: "Explore Kerala.",
    category_id: category.id,
    featured_media_id: mediaVisible.id,
    featured: true,
    published_on: "2026-12-01",
  }, { revision: 2 });
  const hiddenArticle = makeRow("articles", 6, {
    slug: "unpublished-preview",
    title: "Unpublished Preview",
    excerpt: "Should never appear.",
    category_id: category.id,
    featured: false,
    published_on: "2026-12-02",
    visible: false,
  });
  const visibleBlock = makeRow("article_blocks", 7, {
    article_id: article.id,
    kind: "paragraph",
    body: "Published paragraph.",
  });
  const orphanedBlock = makeRow("article_blocks", 8, {
    article_id: hiddenArticle.id,
    kind: "paragraph",
    body: "Belongs to hidden article.",
  });
  const page = makeRow("pages", 9, {
    page_key: "home",
    title: "Royal Castellane Holidays",
    hero_media_id: mediaVisible.id,
  });
  const hiddenPage = makeRow("pages", 10, {
    page_key: "about",
    title: "Hidden About Page",
    visible: false,
  });
  const section = makeRow("sections", 11, {
    page_id: page.id,
    section_key: "hero",
    heading: "Bespoke Travel",
  });
  const hiddenParentSection = makeRow("sections", 12, {
    page_id: hiddenPage.id,
    section_key: "intro",
    heading: "Hidden Page Section",
  });
  const sectionItem = makeRow("section_items", 13, {
    section_id: section.id,
    item_key: "highlight",
    label: "Curated Journeys",
    media_id: mediaVisible.id,
  });
  const orphanedSectionItem = makeRow("section_items", 14, {
    section_id: hiddenParentSection.id,
    item_key: "hidden-item",
    label: "Hidden Item",
  });

  return {
    media: [mediaVisible, mediaHidden],
    settings: [makeRow("settings", 15, { singleton: true, name: "Royal Castellane Holidays" })],
    phones: [makeRow("phones", 16, { phone_key: "main", number: "+919876543210", display: "+91 98765 43210", is_primary: true })],
    navigation: [makeRow("navigation", 17, { placement: "main", item_key: "home", label: "Home", href: "/" })],
    pages: [page, hiddenPage],
    sections: [section, hiddenParentSection],
    section_items: [sectionItem, orphanedSectionItem],
    destinations: [makeRow("destinations", 18, { slug: "munnar", name: "Munnar", href: "/contact", media_id: mediaVisible.id })],
    leaders: [makeRow("leaders", 19, { slug: "director", name: "Director Name", designation: "Director", image_id: mediaVisible.id })],
    categories: [category, hiddenCategory],
    articles: [article, hiddenArticle],
    article_blocks: [visibleBlock, orphanedBlock],
  };
}

function createFixture(options = {}) {
  const role = options.role ?? "editor";
  const authBase = testAuth({
    token: "token" in options ? options.token : "valid",
    profile: "profile" in options
      ? options.profile
      : { id: actorId, display_name: "Fixture Publisher", role, is_active: options.active !== false },
  });
  const dataset = options.dataset ?? defaultPublishedDataset();
  const listCalls = [];
  const content = createContentRepository(authBase, async (name, args) => {
    assert.equal(name, "cms_content_list");
    listCalls.push(args);
    const rows = dataset[args.p_resource] ?? [];
    const matching = rows.filter((row) => args.p_id == null || row.id === args.p_id);
    return { error: null, data: matching.slice(args.p_offset, args.p_offset + args.p_limit) };
  });
  const auth = { ...authBase, content };

  const files = new Map(options.initialFiles ?? []);
  const storageCalls = [];
  const storage = options.storage === null ? null : {
    async put(key, payload) {
      storageCalls.push({ op: "put", key });
      if (options.failPut) throw new Error("storage put failed");
      if (files.has(key)) throw new PublishError("conflict");
      files.set(key, options.corruptPut ? payload + "corrupted" : payload);
    },
    async get(key) {
      storageCalls.push({ op: "get", key });
      if (options.failGet) throw new Error("storage get failed");
      return files.has(key) ? files.get(key) : null;
    },
    async exists(key) {
      storageCalls.push({ op: "exists", key });
      if (options.failExists) throw new Error("storage exists failed");
      return files.has(key);
    },
    async remove(key) {
      storageCalls.push({ op: "remove", key });
      files.delete(key);
    },
    async writeActivePointer(pointer) {
      storageCalls.push({ op: "writeActivePointer", pointer });
      if (options.failPointer) throw new Error("pointer failed");
      files.set(ACTIVE_VERSION_POINTER_KEY, JSON.stringify(pointer));
    },
  };

  let snapshotSeq = 100;
  const snapshots = new Map((options.initialSnapshots ?? []).map((row) => [row.id, { ...row }]));
  const rpcCalls = [];

  const server = options.server === null ? null : {
    async getActiveSnapshot() {
      if (options.failRead) throw new PublishError("unavailable");
      return [...snapshots.values()].find((s) => s.status === "active") ?? null;
    },
    async getSnapshotById(id) {
      if (options.failRead) throw new PublishError("unavailable");
      return snapshots.get(id) ?? null;
    },
    async getSnapshotByKey(key) {
      if (options.failRead) throw new PublishError("unavailable");
      return [...snapshots.values()].find((row) => row.snapshot_key === key) ?? null;
    },
    async listSnapshots({ limit = 25, offset = 0 } = {}) {
      if (options.failRead) throw new PublishError("unavailable");
      return [...snapshots.values()]
        .sort((a, b) => b.published_at.localeCompare(a.published_at))
        .slice(offset, offset + limit);
    },
    async publishSnapshot(input) {
      rpcCalls.push({ fn: "publish_snapshot", input });
      if (options.publishRpcError) throw publishRpcError(options.publishRpcError);
      const current = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      if (current) {
        current.status = "superseded";
        current.deactivated_at = "2026-12-06T12:00:00Z";
      }
      const id = makeId(++snapshotSeq);
      snapshots.set(id, {
        id,
        snapshot_key: input.snapshotKey,
        snapshot_hash: input.snapshotHash,
        schema_version: input.schemaVersion,
        status: "active",
        published_by: input.actorId,
        change_summary: input.changeSummary,
        published_at: "2026-12-06T12:00:00Z",
        activated_at: "2026-12-06T12:00:00Z",
        deactivated_at: null,
        cache_artifact_written: false,
        created_at: "2026-12-06T12:00:00Z",
      });
      return { newSnapshotId: id, supersededId: current?.id ?? null };
    },
    async rollbackSnapshot(input) {
      rpcCalls.push({ fn: "rollback_snapshot", input });
      if (options.rollbackRpcError) throw publishRpcError(options.rollbackRpcError);
      const target = snapshots.get(input.targetSnapshotId);
      if (!target) throw publishRpcError("P0008");
      if (target.status !== "superseded" && target.status !== "rolled_back") {
        throw publishRpcError("P0009");
      }
      const current = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      if (current) {
        current.status = "rolled_back";
        current.deactivated_at = "2026-12-06T12:05:00Z";
      }
      target.status = "active";
      target.activated_at = "2026-12-06T12:05:00Z";
      target.deactivated_at = null;
      return { restoredSnapshotId: target.id, replacedSnapshotId: current?.id ?? null };
    },
  };

  let revalidatedCount = 0;
  let clockMs = Date.parse("2026-12-06T12:00:00.000Z");
  const revalidate = () => {
    if (options.failRevalidate) throw new Error("revalidate failed");
    revalidatedCount += 1;
  };

  return {
    deps: {
      origin,
      auth,
      server,
      storage,
      revalidate,
      now: () => new Date(clockMs++),
    },
    files,
    snapshots,
    listCalls,
    storageCalls,
    rpcCalls,
    get revalidatedCount() {
      return revalidatedCount;
    },
  };
}

function formRequest(body, requestOrigin = origin) {
  return new Request(origin + "/api/admin/publish", {
    method: "POST",
    headers: requestOrigin === null ? {} : { Origin: requestOrigin },
    body: typeof body === "string" ? new URLSearchParams(body) : new URLSearchParams(body),
  });
}

function jsonRequest(body, requestOrigin = origin) {
  return new Request(origin + "/api/admin/publish", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(requestOrigin === undefined ? {} : { Origin: requestOrigin }),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("editors and super_admins can publish snapshots and roll back via RPCs with cache invalidation", async () => {
  for (const role of ["editor", "super_admin"]) {
    const fx = createFixture({ role });
    const article = defaultPublishedDataset().articles[0];

    const pubRes = await publishContent(
      formRequest({
        kind: "publish",
        changeSummary: "  December holiday update  ",
        expectedActiveSnapshotId: "",
        expectedRevisions: JSON.stringify({ [article.id]: article.revision }),
      }),
      fx.deps,
    );
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.headers.get("cache-control"), "private, no-store");
    const pubJson = await pubRes.json();
    assert.equal(pubJson.supersededId, null);
    assert.equal(pubJson.schemaVersion, CURRENT_SCHEMA_VERSION);
    assert.equal(pubJson.cacheArtifactWritten, true);
    assert.equal(pubJson.revalidated, true);
    assert.equal(fx.revalidatedCount, 1);
    assert.equal(fx.rpcCalls.length, 1);
    assert.equal(fx.rpcCalls[0].fn, "publish_snapshot");
    assert.equal(fx.rpcCalls[0].input.actorId, actorId);
    assert.equal(fx.rpcCalls[0].input.changeSummary, "December holiday update");

    const storedSnapshot = fx.files.get(pubJson.snapshotKey);
    assert.ok(storedSnapshot);
    assert.equal(createHash("sha256").update(storedSnapshot, "utf8").digest("hex"), pubJson.snapshotHash);
    const pointer = JSON.parse(fx.files.get(ACTIVE_VERSION_POINTER_KEY));
    assert.equal(pointer.snapshotId, pubJson.snapshotId);
    assert.equal(pointer.snapshotKey, pubJson.snapshotKey);

    // Publish a second snapshot via JSON transport (with expectedActiveSnapshotId matching first)
    const pubRes2 = await handlePublishRequest(
      jsonRequest({
        kind: "publish",
        changeSummary: "Second release",
        expectedActiveSnapshotId: pubJson.snapshotId,
      }),
      fx.deps,
    );
    assert.equal(pubRes2.status, 200);
    const pubJson2 = await pubRes2.json();
    assert.equal(pubJson2.supersededId, pubJson.snapshotId);
    assert.equal(fx.snapshots.get(pubJson.snapshotId).status, "superseded");
    assert.equal(fx.snapshots.get(pubJson2.snapshotId).status, "active");

    // Roll back to first snapshot
    const rbRes = await rollbackContent(
      jsonRequest({
        targetSnapshotId: pubJson.snapshotId,
        changeSummary: "Restore first release",
        expectedActiveSnapshotId: pubJson2.snapshotId,
      }),
      fx.deps,
    );
    assert.equal(rbRes.status, 200);
    assert.equal(rbRes.headers.get("cache-control"), "private, no-store");
    const rbJson = await rbRes.json();
    assert.equal(rbJson.restoredSnapshotId, pubJson.snapshotId);
    assert.equal(rbJson.replacedSnapshotId, pubJson2.snapshotId);
    assert.equal(rbJson.cacheArtifactWritten, true);
    assert.equal(rbJson.revalidated, true);
    assert.equal(fx.snapshots.get(pubJson.snapshotId).status, "active");
    assert.equal(fx.snapshots.get(pubJson2.snapshotId).status, "rolled_back");
  }
});

test("post-commit advisory pointer and revalidation failures remain non-fatal", async () => {
  const fx = createFixture({ role: "super_admin", failPointer: true, failRevalidate: true });
  const res = await publishContent(formRequest({ changeSummary: "Resilient publish" }), fx.deps);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.cacheArtifactWritten, false);
  assert.equal(body.revalidated, false);
  assert.equal(fx.snapshots.get(body.snapshotId).status, "active");

  const res2 = await publishContent(formRequest({ changeSummary: "Second release" }), fx.deps);
  assert.equal(res2.status, 200);
  const body2 = await res2.json();
  const rbRes = await rollbackContent(
    formRequest({ targetSnapshotId: body.snapshotId, changeSummary: "Resilient rollback" }),
    fx.deps,
  );
  assert.equal(rbRes.status, 200);
  const rbBody = await rbRes.json();
  assert.equal(rbBody.cacheArtifactWritten, false);
  assert.equal(rbBody.revalidated, false);
  assert.equal(fx.snapshots.get(body.snapshotId).status, "active");
  assert.equal(fx.snapshots.get(body2.snapshotId).status, "rolled_back");
});

test("unauthorized roles, inactive admins, anonymous sessions, and foreign origins are denied before touching storage or RPCs", async () => {
  for (const [options, expectedStatus] of [
    [{ role: "viewer" }, 403],
    [{ role: "editor", active: false }, 403],
    [{ profile: null }, 403],
    [{ profile: { id: targetId, display_name: "Mismatch", role: "super_admin", is_active: true } }, 403],
    [{ token: null }, 401],
    [{ token: "unavailable" }, 503],
  ]) {
    const fx = createFixture(options);
    const pub = await publishContent(formRequest({ changeSummary: "Unauthorized" }), fx.deps);
    assert.equal(pub.status, expectedStatus);
    assert.equal(pub.headers.get("cache-control"), "private, no-store");

    const rb = await rollbackContent(formRequest({ targetSnapshotId: targetId }), fx.deps);
    assert.equal(rb.status, expectedStatus);
    assert.equal(fx.storageCalls.length, 0);
    assert.equal(fx.rpcCalls.length, 0);
  }

  // Foreign, null, or missing Origin is blocked with 403; missing server origin is 503
  const fx = createFixture({ role: "super_admin" });
  for (const reqOrigin of ["https://attacker.example", "null", null]) {
    const res = await publishContent(formRequest({ changeSummary: "Cross origin" }, reqOrigin), fx.deps);
    assert.equal(res.status, 403);
  }
  const noOriginRes = await publishContent(formRequest({}), { ...fx.deps, origin: null });
  assert.equal(noOriginRes.status, 503);
  assert.equal(fx.rpcCalls.length, 0);

  // Mid-flight deactivation between pre-check and RPC re-verification stops before RPC
  let calls = 0;
  const raceAuth = {
    async identify() {
      return { id: actorId, aal: "aal2" };
    },
    async findProfile() {
      calls += 1;
      return { id: actorId, display_name: "Raced", role: "editor", is_active: calls <= 1 };
    },
    content: fx.deps.auth.content,
  };
  await assert.rejects(
    publishSnapshot({ ...fx.deps, auth: raceAuth }, { changeSummary: "Race" }),
    (err) => err instanceof PublishError && err.code === "forbidden",
  );
  assert.equal(fx.rpcCalls.length, 0);
});

test("readPublishState restricts history to publishers and never exposes draft content", async () => {
  const activeSnap = {
    id: makeId(200),
    snapshot_key: "snapshots/snapshot-2026-12-06T09-00-00-000Z-aaaaaaaaaaaa.json",
    snapshot_hash: "a".repeat(64),
    schema_version: 1,
    status: "active",
    published_by: actorId,
    change_summary: "Active",
    published_at: timestamp,
    activated_at: timestamp,
    deactivated_at: null,
    cache_artifact_written: true,
    created_at: timestamp,
  };
  const oldSnap = {
    ...activeSnap,
    id: makeId(201),
    snapshot_key: "snapshots/snapshot-2026-12-05T09-00-00-000Z-bbbbbbbbbbbb.json",
    snapshot_hash: "b".repeat(64),
    status: "superseded",
    deactivated_at: timestamp,
  };

  const viewerFx = createFixture({ role: "viewer", initialSnapshots: [activeSnap, oldSnap] });
  const viewerRes = await readPublishState(viewerFx.deps);
  assert.equal(viewerRes.status, 200);
  assert.equal(viewerRes.headers.get("cache-control"), "private, no-store");
  const viewerJson = await viewerRes.json();
  assert.equal(viewerJson.activeSnapshot.id, activeSnap.id);
  assert.equal(Object.hasOwn(viewerJson, "history"), false);
  assert.equal(Object.hasOwn(viewerJson.activeSnapshot, "published_by"), false);

  const editorFx = createFixture({ role: "editor", initialSnapshots: [activeSnap, oldSnap] });
  const editorRes = await readPublishState(editorFx.deps);
  assert.equal(editorRes.status, 200);
  const editorJson = await editorRes.json();
  assert.equal(editorJson.activeSnapshot.id, activeSnap.id);
  assert.equal(editorJson.history.length, 2);

  const anonFx = createFixture({ token: null });
  assert.equal((await readPublishState(anonFx.deps)).status, 401);
});

test("draft, hidden, and broken-reference records are never exposed in published snapshots", async () => {
  const fx = createFixture({ role: "super_admin" });
  const assembled = await assemblePublishedSnapshot(fx.deps.auth.content, {
    now: new Date("2026-12-06T12:00:00.000Z"),
  });

  // All list calls strictly requested state = "published"
  assert.ok(fx.listCalls.length >= 12);
  assert.ok(fx.listCalls.every((call) => call.p_state === "published"));

  // Hidden rows and children of hidden parents are excluded
  assert.equal(assembled.payload.resources.media.length, 1);
  assert.equal(assembled.payload.resources.pages.length, 1);
  assert.equal(assembled.payload.resources.sections.length, 1);
  assert.equal(assembled.payload.resources.section_items.length, 1);
  assert.equal(assembled.payload.resources.categories.length, 1);
  assert.equal(assembled.payload.resources.articles.length, 1);
  assert.equal(assembled.payload.resources.article_blocks.length, 1);

  // Internal CMS fields (state, revision, created_at, updated_at, visible) are stripped
  const serialized = JSON.parse(assembled.serialized);
  const article = serialized.resources.articles[0];
  assert.equal(article.slug, "kerala-guide");
  for (const internalField of ["state", "revision", "created_at", "updated_at", "updated_by", "visible"]) {
    assert.equal(Object.hasOwn(article, internalField), false);
  }

  // Defense-in-depth: if repository ever returns a draft row, assembly refuses
  const draftContent = {
    async list(resource) {
      if (resource === "categories") {
        return [makeRow("categories", 3, { slug: "kerala", label: "Kerala" }, { state: "draft" })];
      }
      return [];
    },
  };
  await assert.rejects(
    assemblePublishedSnapshot(draftContent),
    (err) => err instanceof PublishError && err.code === "invalid",
  );

  // Published article referencing a hidden category fails validation
  const badCategoryData = defaultPublishedDataset();
  badCategoryData.articles[0] = makeRow("articles", 5, {
    slug: "broken-cat",
    title: "Broken Cat",
    excerpt: "Uses hidden category.",
    category_id: badCategoryData.categories[1].id,
    featured: false,
    published_on: "2026-12-01",
  });
  const badCatFx = createFixture({ role: "editor", dataset: badCategoryData });
  assert.equal((await publishContent(formRequest({}), badCatFx.deps)).status, 400);
  assert.equal(badCatFx.rpcCalls.length, 0);

  // Published page referencing a hidden media record fails validation
  const badMediaData = defaultPublishedDataset();
  badMediaData.pages[0] = makeRow("pages", 9, {
    page_key: "home",
    title: "Home",
    hero_media_id: badMediaData.media[1].id,
  });
  const badMediaFx = createFixture({ role: "editor", dataset: badMediaData });
  assert.equal((await publishContent(formRequest({}), badMediaFx.deps)).status, 400);
  assert.equal(badMediaFx.rpcCalls.length, 0);
});

test("input validation rejects malformed payloads, forged fields, bad summaries, and invalid IDs", async () => {
  const fx = createFixture({ role: "super_admin" });

  const badRequests = [
    formRequest({ changeSummary: "<script>alert(1)</script>" }),
    formRequest({ changeSummary: "Bad\0control" }),
    formRequest({ changeSummary: "a".repeat(501) }),
    formRequest({ expectedActiveSnapshotId: "not-a-uuid" }),
    formRequest({ expectedRevisions: "{bad-json" }),
    formRequest({ expectedRevisions: JSON.stringify({ "not-uuid": 1 }) }),
    formRequest({ expectedRevisions: JSON.stringify({ [actorId]: -1 }) }),
    formRequest({ actorId: targetId }),
    formRequest({ p_actor_id: targetId }),
    formRequest({ status: "active" }),
    formRequest("changeSummary=a&changeSummary=b"),
    jsonRequest("{malformed"),
    jsonRequest(["array"]),
    jsonRequest({ kind: "rollback", targetSnapshotId: targetId }), // wrong kind for publishContent
    new Request(origin + "/api/admin/publish", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "text/plain" },
      body: "changeSummary=test",
    }),
    jsonRequest({ changeSummary: "x".repeat(70000) }),
  ];

  for (const req of badRequests) {
    const res = await publishContent(req, fx.deps);
    assert.equal(res.status, 400);
  }

  for (const req of [
    formRequest({ targetSnapshotId: "not-a-uuid" }),
    formRequest({}),
    formRequest({ targetSnapshotId: targetId, changeSummary: "<b>bad</b>" }),
    formRequest({ targetSnapshotId: targetId, actorId }),
    jsonRequest({ kind: "publish" }),
  ]) {
    const res = await rollbackContent(req, fx.deps);
    assert.equal(res.status, 400);
  }

  assert.equal(fx.storageCalls.length, 0);
  assert.equal(fx.rpcCalls.length, 0);
});

test("stale revisions and concurrency conflicts reject cleanly with 409", async () => {
  const activeSnap = {
    id: makeId(250),
    snapshot_key: "snapshots/snapshot-2026-12-06T09-00-00-000Z-aaaaaaaaaaaa.json",
    snapshot_hash: "a".repeat(64),
    schema_version: 1,
    status: "active",
    published_by: actorId,
    change_summary: "Active",
    published_at: timestamp,
    activated_at: timestamp,
    deactivated_at: null,
    cache_artifact_written: true,
    created_at: timestamp,
  };
  const supersededSnap = {
    ...activeSnap,
    id: makeId(251),
    snapshot_key: "snapshots/snapshot-2026-12-05T09-00-00-000Z-bbbbbbbbbbbb.json",
    snapshot_hash: "b".repeat(64),
    status: "superseded",
    deactivated_at: timestamp,
  };

  // Stale expectedActiveSnapshotId on publish
  const fx1 = createFixture({ role: "editor", initialSnapshots: [activeSnap] });
  const staleActive = await publishContent(
    formRequest({ expectedActiveSnapshotId: makeId(999) }),
    fx1.deps,
  );
  assert.equal(staleActive.status, 409);
  assert.equal(fx1.storageCalls.length, 0);

  // Stale expectedRevisions (article is at revision 2, caller expects 1)
  const article = defaultPublishedDataset().articles[0];
  const staleRev = await publishContent(
    jsonRequest({
      expectedActiveSnapshotId: activeSnap.id,
      expectedRevisions: { [article.id]: 1 },
    }),
    fx1.deps,
  );
  assert.equal(staleRev.status, 409);
  assert.equal(fx1.storageCalls.length, 0);

  // Missing expectedRevisions ID (e.g. deleted/unpublished)
  const missingRev = await publishContent(
    jsonRequest({
      expectedActiveSnapshotId: activeSnap.id,
      expectedRevisions: { [makeId(888)]: 0 },
    }),
    fx1.deps,
  );
  assert.equal(missingRev.status, 409);
  assert.equal(fx1.storageCalls.length, 0);

  // Stale expectedActiveSnapshotId on rollback
  const fx2 = createFixture({
    role: "super_admin",
    initialSnapshots: [activeSnap, supersededSnap],
    initialFiles: [[supersededSnap.snapshot_key, "{}"], [activeSnap.snapshot_key, "{}"]],
  });
  const staleRb = await rollbackContent(
    formRequest({ targetSnapshotId: supersededSnap.id, expectedActiveSnapshotId: makeId(999) }),
    fx2.deps,
  );
  assert.equal(staleRb.status, 409);
  assert.equal(fx2.rpcCalls.length, 0);

  // Cannot rollback to active, failed, or in_progress snapshot
  const failedSnap = { ...supersededSnap, id: makeId(252), status: "failed" };
  const fx3 = createFixture({
    role: "super_admin",
    initialSnapshots: [activeSnap, failedSnap],
    initialFiles: [[activeSnap.snapshot_key, "{}"], [failedSnap.snapshot_key, "{}"]],
  });
  assert.equal((await rollbackContent(formRequest({ targetSnapshotId: activeSnap.id }), fx3.deps)).status, 409);
  assert.equal((await rollbackContent(formRequest({ targetSnapshotId: failedSnap.id }), fx3.deps)).status, 409);
  assert.equal(fx3.rpcCalls.length, 0);

  // Advisory lock contention P0001 and unique violation 23505 never revalidate
  for (const code of ["P0001", "23505"]) {
    const lockedFx = createFixture({ role: "editor", publishRpcError: code });
    assert.equal((await publishContent(formRequest({}), lockedFx.deps)).status, 409);
    assert.equal(lockedFx.revalidatedCount, 0);
  }
});

test("missing snapshots, schema mismatches, and storage failures abort safely before DB RPC", async () => {
  const supersededSnap = {
    id: makeId(301),
    snapshot_key: "snapshots/snapshot-2026-12-05T09-00-00-000Z-cccccccccccc.json",
    snapshot_hash: "c".repeat(64),
    schema_version: 1,
    status: "superseded",
    published_by: actorId,
    change_summary: "Old",
    published_at: timestamp,
    activated_at: timestamp,
    deactivated_at: timestamp,
    cache_artifact_written: true,
    created_at: timestamp,
  };

  // Non-existent snapshot row -> 404
  const missingRowFx = createFixture({ role: "editor" });
  assert.equal((await rollbackContent(formRequest({ targetSnapshotId: makeId(999) }), missingRowFx.deps)).status, 404);
  assert.equal(missingRowFx.rpcCalls.length, 0);

  // Snapshot row exists in DB but file missing from storage -> 404, RPC not called
  const missingFileFx = createFixture({ role: "editor", initialSnapshots: [supersededSnap] });
  assert.equal((await rollbackContent(formRequest({ targetSnapshotId: supersededSnap.id }), missingFileFx.deps)).status, 404);
  assert.equal(missingFileFx.rpcCalls.length, 0);

  // Incompatible schema_version -> 400, RPC not called
  const badSchemaFx = createFixture({
    role: "editor",
    initialSnapshots: [{ ...supersededSnap, schema_version: 99 }],
    initialFiles: [[supersededSnap.snapshot_key, "{}"]],
  });
  assert.equal((await rollbackContent(formRequest({ targetSnapshotId: supersededSnap.id }), badSchemaFx.deps)).status, 400);
  assert.equal(badSchemaFx.rpcCalls.length, 0);

  // Upload failure -> 503, RPC not called
  const putFailFx = createFixture({ role: "editor", failPut: true });
  assert.equal((await publishContent(formRequest({}), putFailFx.deps)).status, 503);
  assert.equal(putFailFx.rpcCalls.length, 0);

  // Hash verification mismatch -> removes orphaned file, returns 503, RPC not called
  const corruptFx = createFixture({ role: "editor", corruptPut: true });
  assert.equal((await publishContent(formRequest({}), corruptFx.deps)).status, 503);
  assert.equal(corruptFx.rpcCalls.length, 0);
  assert.ok(corruptFx.storageCalls.some((c) => c.op === "remove"));
  assert.equal(corruptFx.files.size, 0);

  // Missing storage / server config fails closed with 503
  assert.equal((await publishContent(formRequest({}), { ...missingRowFx.deps, storage: null })).status, 503);
  assert.equal((await publishContent(formRequest({}), { ...missingRowFx.deps, server: null })).status, 503);
});

test("database errors map safely without leaking internal details", async () => {
  for (const [sqlstate, expectedStatus] of [
    ["P0005", 401],
    ["P0006", 403],
    ["P0007", 403],
    ["42501", 403],
    ["P0008", 404],
    ["P0009", 409],
    ["P0001", 409],
    ["23505", 409],
    ["40001", 409],
    ["40P01", 409],
    ["23503", 409],
    ["22023", 400],
    ["23502", 400],
    ["23514", 400],
    ["22P02", 400],
    ["XX000", 503],
  ]) {
    const fx = createFixture({ role: "super_admin", publishRpcError: sqlstate });
    const res = await publishContent(formRequest({}), fx.deps);
    assert.equal(res.status, expectedStatus, `SQLSTATE ${sqlstate}`);
    const body = await res.json();
    assert.equal(Object.hasOwn(body, "message"), false);
  }

  // Rollback RPC P0008 (concurrent deletion/missing) -> 404
  const validBody = JSON.stringify({
    schemaVersion: CURRENT_SCHEMA_VERSION,
    generatedAt: timestamp,
    resources: {
      media: [], settings: [], phones: [], navigation: [],
      pages: [], sections: [], section_items: [], destinations: [],
      leaders: [], categories: [], articles: [], article_blocks: [],
    },
  });
  const snap = {
    id: makeId(401),
    snapshot_key: "snapshots/snapshot-2026-12-05T09-00-00-000Z-dddddddddddd.json",
    snapshot_hash: createHash("sha256").update(validBody, "utf8").digest("hex"),
    schema_version: 1,
    status: "superseded",
    published_by: actorId,
    change_summary: "Old",
    published_at: timestamp,
    activated_at: timestamp,
    deactivated_at: timestamp,
    cache_artifact_written: true,
    created_at: timestamp,
  };
  const rbDbFail = createFixture({
    role: "super_admin",
    initialSnapshots: [snap],
    initialFiles: [[snap.snapshot_key, validBody]],
    rollbackRpcError: "P0008",
  });
  assert.equal((await rollbackContent(formRequest({ targetSnapshotId: snap.id }), rbDbFail.deps)).status, 404);
});

test("Supabase snapshot storage preserves original bytes, rejects duplicates, and scopes pointer and delete operations", async () => {
  const env = {
    CMS_SUPABASE_URL: "http://127.0.0.1:54321",
    CMS_PUBLISH_SERVICE_KEY: "sb_secret_snapshot_test",
    CMS_SNAPSHOT_STORAGE_BUCKET: "cms-snapshots-test",
  };
  const base = "/storage/v1/object/cms-snapshots-test";
  const key = "snapshots/snapshot-test.json";
  const original = '{\n  "title": "Kochi ☀"\n}\n';
  const objects = new Map();
  const removed = [];
  const downloadNonces = new Set();
  let nextError;
  const storage = createSnapshotStorage(async (url, init) => {
    assert.equal(url.origin, env.CMS_SUPABASE_URL);
    assert.equal(init.headers.get("apikey"), env.CMS_PUBLISH_SERVICE_KEY);
    assert.equal(init.headers.has("Authorization"), false);
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.ok(init.signal instanceof AbortSignal);
    if (nextError) {
      const [status, code] = nextError;
      return Response.json({ code, message: "fixture provider detail" }, { status });
    }
    if (init.method === "DELETE") {
      assert.equal(url.pathname, base);
      const { prefixes } = JSON.parse(init.body);
      assert.equal(prefixes.length, 1);
      removed.push(prefixes[0]);
      return Response.json(objects.delete(prefixes[0]) ? [{ name: prefixes[0] }] : []);
    }
    if (url.pathname.startsWith("/storage/v1/object/info/")) {
      assert.equal(init.method, "GET");
      const objectKey = url.pathname.slice("/storage/v1/object/info/cms-snapshots-test/".length);
      return objects.has(objectKey) ? Response.json({ name: objectKey }) : Response.json({ code: "NoSuchKey" }, { status: 404 });
    }
    assert.ok(url.pathname.startsWith(base + "/"));
    const objectKey = url.pathname.slice(base.length + 1);
    if (init.method === "POST") {
      assert.equal(init.headers.get("content-type"), "application/json");
      const isPointer = objectKey === ACTIVE_VERSION_POINTER_KEY;
      assert.equal(init.headers.get("x-upsert"), String(isPointer));
      if (!isPointer && objects.has(objectKey)) {
        return Response.json({ code: "ResourceAlreadyExists" }, { status: 409 });
      }
      objects.set(objectKey, Buffer.from(init.body));
      return Response.json({ Id: "fixture-object", Key: "cms-snapshots-test/" + objectKey });
    }
    assert.equal(init.method, "GET");
    const nonce = url.searchParams.get("cacheNonce");
    assert.match(nonce, /^[a-f0-9-]{36}$/);
    assert.equal(downloadNonces.has(nonce), false);
    downloadNonces.add(nonce);
    return objects.has(objectKey)
      ? new Response(objects.get(objectKey))
      : Response.json({ code: "NoSuchKey" }, { status: 404 });
  }, env);

  assert.ok(storage);
  assert.equal(createSnapshotStorage(fetch, { ...env, CMS_SNAPSHOT_STORAGE_KEY: "" }), null);
  assert.equal(createSnapshotStorage(fetch, { ...env, CMS_SNAPSHOT_STORAGE_BUCKET: "../bad-bucket" }), null);
  await assert.rejects(storage.put(key, "x".repeat(MAX_SNAPSHOT_BYTES + 1)), { code: "invalid" });
  await storage.put(key, original);
  assert.deepEqual(objects.get(key), Buffer.from(original, "utf8"));
  assert.equal(await storage.get(key), original);
  assert.equal(await storage.exists(key), true);
  await assert.rejects(storage.put(key, '{"overwritten":true}'), { code: "conflict" });
  assert.equal(await storage.get(key), original);
  assert.deepEqual(removed, []);

  await storage.writeActivePointer({ snapshotKey: key });
  await storage.writeActivePointer({ snapshotKey: "snapshots/snapshot-other.json" });
  assert.deepEqual(JSON.parse(objects.get(ACTIVE_VERSION_POINTER_KEY)), { snapshotKey: "snapshots/snapshot-other.json" });
  await storage.removeActivePointer();
  await assert.rejects(storage.remove("../active-version.json"), { code: "invalid" });
  assert.deepEqual(removed, [ACTIVE_VERSION_POINTER_KEY]);
  assert.equal(await storage.get(key), original);
  await storage.remove(key);
  await storage.remove(key);
  assert.deepEqual(removed, [ACTIVE_VERSION_POINTER_KEY, key, key]);
  assert.equal(await storage.get(key), null);
  assert.equal(await storage.exists(key), false);

  for (const failure of [[404, "NoSuchBucket"], [404, "not_found"], [401, "InvalidJWT"], [403, "AccessDenied"], [503, "InternalError"]]) {
    nextError = failure;
    for (const operation of ["get", "exists", "remove"]) {
      await assert.rejects(storage[operation](key), { code: "unavailable" });
    }
  }
});

test("Supabase snapshot storage recognizes only the typed missing-key response at HTTP 400 or 404", async () => {
  const env = {
    CMS_SUPABASE_URL: "http://127.0.0.1:54321",
    CMS_PUBLISH_SERVICE_KEY: "sb_secret_snapshot_test",
    CMS_SNAPSHOT_STORAGE_BUCKET: "cms-snapshots-test",
  };
  const key = "snapshots/snapshot-missing-key.json";
  const cases = [
    { status: 404, code: "NoSuchKey", missing: true },
    { status: 400, code: "NoSuchKey", missing: true },
    { status: 400, code: "InvalidRequest" },
    { status: 400, code: "NoSuchBucket" },
    { status: 400, code: "nosuchkey" },
    { status: 400 },
    { status: 404, code: "not_found" },
    { status: 401, code: "InvalidJWT" },
    { status: 403, code: "AccessDenied" },
    { status: 403, code: "NoSuchKey" },
    { status: 503, code: "InternalError" },
  ];
  for (const { status, code, missing } of cases) {
    const description = `HTTP ${status}, code ${code ?? "(none)"}`;
    const calls = [];
    const storage = createSnapshotStorage(async (url, init) => {
      calls.push([init.method, url.pathname]);
      return Response.json({ code, message: "NoSuchKey" }, { status });
    }, env);
    assert.ok(storage);

    if (missing) {
      assert.equal(await storage.exists(key), false, description);
      assert.equal(await storage.get(key), null, description);
      await assert.doesNotReject(storage.remove(key), description);
    } else {
      for (const method of ["exists", "get", "remove"]) {
        await assert.rejects(storage[method](key), { code: "unavailable" }, description);
      }
    }
    assert.deepEqual(calls, [
      ["GET", "/storage/v1/object/info/cms-snapshots-test/" + key],
      ["GET", "/storage/v1/object/cms-snapshots-test/" + key],
      ["DELETE", "/storage/v1/object/cms-snapshots-test"],
    ]);
  }
});

test("publish cleanup preserves duplicate, referenced, and uncertain objects", async () => {
  const duplicate = createFixture({ role: "editor" });
  duplicate.deps.now = () => new Date(timestamp);
  const first = await publishSnapshot(duplicate.deps);
  const original = duplicate.files.get(first.snapshotKey);
  await assert.rejects(() => publishSnapshot(duplicate.deps), { code: "conflict" });
  assert.equal(duplicate.files.get(first.snapshotKey), original);
  assert.equal(duplicate.rpcCalls.length, 1);
  assert.equal(duplicate.storageCalls.some(({ op }) => op === "remove"), false);

  const rejected = createFixture({ role: "editor", publishRpcError: "23505" });
  await assert.rejects(() => publishSnapshot(rejected.deps), { code: "conflict" });
  assert.ok(rejected.storageCalls.some(({ op }) => op === "remove"));
  assert.equal(rejected.files.size, 0);

  for (const outcome of ["referenced", "unverifiable", "ambiguous"]) {
    const fixture = createFixture({ role: "editor", publishRpcError: outcome === "ambiguous" ? "XX000" : "23505" });
    let lookups = 0;
    fixture.deps.server.getSnapshotByKey = async () => {
      lookups += 1;
      if (outcome === "unverifiable") throw new Error("Metadata unavailable");
      return outcome === "referenced" ? { id: makeId(201) } : null;
    };
    await assert.rejects(() => publishSnapshot(fixture.deps), { code: outcome === "ambiguous" ? "unavailable" : "conflict" });
    assert.equal(fixture.storageCalls.some(({ op }) => op === "remove"), false);
    assert.equal(fixture.files.size, 1);
    assert.equal(lookups, outcome === "ambiguous" ? 0 : 1);
  }
});

test("server-only PostgREST transport enforces credentials, schema profiles, and redirect rejection", async () => {
  const env = {
    CMS_ORIGIN: origin,
    CMS_SUPABASE_URL: "http://127.0.0.1:54321",
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    CMS_PUBLISH_SERVICE_KEY: "sb_secret_publish_fixture_only",
  };

  assert.equal(createPublishServer(fetch, { ...env, CMS_PUBLISH_SERVICE_KEY: undefined }), null);
  assert.equal(createPublishServer(fetch, { ...env, CMS_PUBLISH_SERVICE_KEY: env.CMS_SUPABASE_PUBLISHABLE_KEY }), null);
  assert.equal(createPublishServer(fetch, { ...env, CMS_SUPABASE_URL: "http://remote.example.com" }), null);
  assert.equal(createPublishServer(fetch, { ...env, CMS_SUPABASE_URL: "https://user@supabase.example" }), null);

  let mode = "publish";
  const server = createPublishServer(async (url, init) => {
    assert.equal(init.redirect, "error");
    assert.equal(init.cache, "no-store");
    assert.equal(init.headers.apikey, env.CMS_PUBLISH_SERVICE_KEY);
    assert.equal(Object.hasOwn(init.headers, "Authorization"), false);

    if (mode === "redirect") {
      return Response.redirect("https://evil.example/rpc", 307);
    }
    if (mode === "secret-leak") {
      return Response.json(
        { code: "P0001", message: "leak " + env.CMS_PUBLISH_SERVICE_KEY },
        { status: 409 },
      );
    }
    if (mode === "malformed") {
      return Response.json({ unexpected: true }, { status: 200 });
    }

    if (url.pathname === "/rest/v1/rpc/publish_snapshot") {
      assert.equal(init.headers["Content-Profile"], "cms");
      assert.equal(init.headers["Accept-Profile"], "cms");
      const payload = JSON.parse(init.body);
      assert.equal(payload.p_actor_id, actorId);
      assert.equal(payload.p_expected_active_snapshot_id, null);
      assert.equal(payload.p_schema_version, 1);
      return Response.json({ new_snapshot_id: targetId, superseded_id: null });
    }
    if (url.pathname === "/rest/v1/rpc/rollback_snapshot") {
      assert.equal(init.headers["Content-Profile"], "cms");
      const payload = JSON.parse(init.body);
      assert.equal(payload.p_target_snapshot_id, targetId);
      assert.equal(payload.p_expected_active_snapshot_id, actorId);
      return Response.json({ restored_snapshot_id: targetId, replaced_snapshot_id: actorId });
    }
    if (url.pathname === "/rest/v1/rpc/unpublish_snapshot") {
      assert.equal(init.headers["Content-Profile"], "cms");
      assert.equal(init.headers["Accept-Profile"], "cms");
      assert.equal(JSON.parse(init.body).p_expected_active_snapshot_id, targetId);
      return Response.json({
        unpublished_snapshot_id: targetId,
        snapshot_key: "snapshots/snapshot-2026-12-06T12-00-00-000Z-aaaaaaaaaaaa.json",
      });
    }
    if (url.pathname === "/rest/v1/snapshot_versions") {
      if (init.method === "PATCH") {
        assert.equal(url.searchParams.get("id"), "eq." + targetId);
        assert.equal(init.headers.Prefer, "return=minimal");
        assert.deepEqual(JSON.parse(init.body), { cache_artifact_written: true });
        return new Response(null, { status: 204 });
      }
      assert.equal(init.headers["Accept-Profile"], "public");
      return Response.json([]);
    }
    throw new Error("Unexpected path: " + url.pathname);
  }, env);

  assert.ok(server);
  assert.equal(await server.getActiveSnapshot(), null);
  await server.markCacheArtifactWritten(targetId, true);
  assert.deepEqual(
    await server.publishSnapshot({
      actorId,
      expectedActiveSnapshotId: null,
      snapshotKey: "snapshots/snapshot-2026-12-06T12-00-00-000Z-aaaaaaaaaaaa.json",
      snapshotHash: "a".repeat(64),
      snapshotSizeBytes: 512,
      schemaVersion: 1,
      changeSummary: "Test",
      auditDiff: null,
    }),
    { newSnapshotId: targetId, supersededId: null },
  );
  assert.deepEqual(
    await server.rollbackSnapshot({
      actorId,
      expectedActiveSnapshotId: actorId,
      targetSnapshotId: targetId,
      changeSummary: "Rollback",
    }),
    { restoredSnapshotId: targetId, replacedSnapshotId: actorId },
  );
  assert.equal(
    (await server.unpublishSnapshot({ actorId, expectedActiveSnapshotId: targetId, changeSummary: "Unpublish" }))
      .unpublishedSnapshotId,
    targetId,
  );

  mode = "redirect";
  await assert.rejects(() => server.getActiveSnapshot(), { name: "PublishError", code: "unavailable" });

  mode = "secret-leak";
  await assert.rejects(
    () => server.rollbackSnapshot({ actorId, expectedActiveSnapshotId: actorId, targetSnapshotId: targetId, changeSummary: "Rollback" }),
    (err) => err.code === "conflict" && !String(err).includes(env.CMS_PUBLISH_SERVICE_KEY),
  );

  mode = "malformed";
  await assert.rejects(
    () => server.rollbackSnapshot({ actorId, expectedActiveSnapshotId: actorId, targetSnapshotId: targetId, changeSummary: "Rollback" }),
    { name: "PublishError", code: "unavailable" },
  );
});

test("Phase 2: cache_artifact_written persistence, rollback integrity verification, and explicit unpublish", async () => {
  const fx = createFixture({ role: "editor" });
  const marked = [];
  let pointerCleared = false;
  let unpublishedCalls = 0;

  fx.deps.server.markCacheArtifactWritten = async (snapshotId, written) => {
    marked.push({ snapshotId, written });
    const row = fx.snapshots.get(snapshotId);
    if (row) row.cache_artifact_written = written;
  };
  fx.deps.server.unpublishSnapshot = async ({ actorId: actId, changeSummary }) => {
    unpublishedCalls += 1;
    const active = [...fx.snapshots.values()].find((r) => r.status === "active");
    if (!active) throw new PublishError("missing");
    active.status = "unpublished";
    active.deactivated_at = timestamp;
    active.cache_artifact_written = false;
    return { unpublishedSnapshotId: active.id, snapshotKey: active.snapshot_key };
  };
  fx.deps.storage.removeActivePointer = async () => {
    pointerCleared = true;
  };

  // 1. Successful publish persists cache_artifact_written = true
  const pub1 = await publishSnapshot(fx.deps, { changeSummary: "Release 1" });
  assert.equal(pub1.cacheArtifactWritten, true);
  assert.deepEqual(marked, [{ snapshotId: pub1.snapshotId, written: true }]);
  assert.equal(fx.snapshots.get(pub1.snapshotId).cache_artifact_written, true);

  // 2. Pointer write failure persists cache_artifact_written = false without failing DB commit
  fx.deps.storage.writeActivePointer = async () => {
    throw new Error("pointer write failed");
  };
  const pub2 = await publishSnapshot(fx.deps, { changeSummary: "Release 2" });
  assert.equal(pub2.cacheArtifactWritten, false);
  assert.equal(fx.snapshots.get(pub2.snapshotId).cache_artifact_written, false);

  // 3. Rollback rejects corrupted storage artifact before calling DB RPC
  fx.files.set(pub1.snapshotKey, '{"corrupted":true}');
  await assert.rejects(
    () => rollbackSnapshot(fx.deps, { targetSnapshotId: pub1.snapshotId, changeSummary: "Bad hash" }),
    { name: "PublishError", code: "invalid" },
  );
  assert.equal(fx.snapshots.get(pub2.snapshotId).status, "active");

  // 4. Unpublish authorization & concurrency guards
  const viewerFx = createFixture({ role: "viewer" });
  assert.equal((await unpublishContent(formRequest({}), { ...viewerFx.deps, origin })).status, 403);
  assert.equal((await unpublishContent(formRequest({}, "https://evil.test"), { ...fx.deps, origin })).status, 403);
  assert.equal(
    (await unpublishContent(formRequest({ expectedActiveSnapshotId: makeId(999) }), { ...fx.deps, origin })).status,
    409,
  );

  // 5. Successful explicit unpublish transitions active -> unpublished, clears pointer, revalidates
  const unpubRes = await unpublishContent(
    formRequest({ changeSummary: "Take offline", expectedActiveSnapshotId: pub2.snapshotId }),
    { ...fx.deps, origin },
  );
  assert.equal(unpubRes.status, 200);
  const unpubBody = await unpubRes.json();
  assert.equal(unpubBody.unpublishedSnapshotId, pub2.snapshotId);
  assert.equal(unpubBody.cacheCleared, true);
  assert.equal(unpubBody.revalidated, true);
  assert.equal(unpublishedCalls, 1);
  assert.equal(pointerCleared, true);
  assert.equal(fx.snapshots.get(pub2.snapshotId).status, "unpublished");
  assert.equal(await fx.deps.server.getActiveSnapshot(), null);

  // 6. validateSnapshotPayload rejects broken category reference
  const invalidPayload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    generatedAt: timestamp,
    resources: {
      media: [], settings: [], phones: [], navigation: [],
      pages: [], sections: [], section_items: [], destinations: [],
      leaders: [], categories: [],
      articles: [{
        id: makeId(50),
        position: 0,
        slug: "orphan",
        title: "Orphan",
        excerpt: "Text",
        category_id: makeId(999),
        published_on: "2026-12-01",
      }],
      article_blocks: [],
    },
  };
  assert.deepEqual(validateSnapshotPayload(invalidPayload), { ok: false, reason: "corrupted" });
});

test("Phase 2 review: rollback followed by draft promotion & full unpublish state transitions", async () => {
  const rowsByResource = new Map([
    ["media", []],
    ["settings", []],
    ["phones", []],
    ["navigation", []],
    ["pages", [makeRow("pages", 10, { page_key: "about", title: "About A" })]],
    ["sections", []],
    ["section_items", []],
    ["destinations", []],
    ["leaders", []],
    ["categories", [makeRow("categories", 11, { slug: "kerala", label: "Kerala" })]],
    ["articles", [makeRow("articles", 12, {
      slug: "story-a", title: "Release A", excerpt: "Excerpt A", category_id: makeId(11), featured: true, published_on: "2026-12-01",
    })]],
    ["article_blocks", []],
  ]);

  const files = new Map();
  const snapshots = new Map();
  let seq = 0;
  let forceConflict = false;

  const contentRepo = {
    async list(resource, state) {
      return (rowsByResource.get(resource) ?? []).filter((r) => r.state === state);
    },
  };
  const auth = {
    ...testAuth({ profile: { id: actorId, display_name: "Editor", role: "editor", is_active: true } }),
    content: contentRepo,
  };
  const server = {
    async getActiveSnapshot() {
      return [...snapshots.values()].find((s) => s.status === "active") ?? null;
    },
    async getSnapshotById(id) {
      return snapshots.get(id) ?? null;
    },
    async listSnapshots() {
      return [...snapshots.values()].reverse();
    },
    async publishSnapshot(input) {
      if (forceConflict) throw new PublishError("conflict");
      for (const draftRef of input.promotedDrafts ?? []) {
        const list = rowsByResource.get(draftRef.resource) ?? [];
        const draftIdx = list.findIndex((r) => r.id === draftRef.id && r.state === "draft");
        if (draftIdx >= 0) {
          const draft = list[draftIdx];
          list.splice(draftIdx, 1);
          const pubIdx = list.findIndex((r) => r.state === "published" && r.slug === draft.slug);
          const promoted = { ...draft, state: "published", revision: (pubIdx >= 0 ? list[pubIdx].revision + 1 : 0) };
          if (pubIdx >= 0) list[pubIdx] = promoted;
          else list.push(promoted);
        }
      }
      const prev = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      if (prev) {
        prev.status = "superseded";
        prev.deactivated_at = timestamp;
      }
      seq += 1;
      const id = makeId(700 + seq);
      const t = new Date(Date.UTC(2026, 11, 8, 10, seq, 0)).toISOString();
      snapshots.set(id, {
        id,
        snapshot_key: input.snapshotKey,
        snapshot_hash: input.snapshotHash,
        schema_version: input.schemaVersion,
        status: "active",
        published_by: input.actorId,
        change_summary: input.changeSummary,
        published_at: t,
        activated_at: t,
        deactivated_at: null,
        cache_artifact_written: false,
        created_at: t,
      });
      return { newSnapshotId: id, supersededId: prev?.id ?? null };
    },
    async rollbackSnapshot(input) {
      if (forceConflict) throw new PublishError("conflict");
      const target = snapshots.get(input.targetSnapshotId);
      if (!target) throw new PublishError("missing");
      const prev = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      if (prev) {
        prev.status = "rolled_back";
        prev.deactivated_at = timestamp;
      }
      target.status = "active";
      target.activated_at = new Date(Date.UTC(2026, 11, 8, 11, 0, 0)).toISOString();
      target.deactivated_at = null;
      return { restoredSnapshotId: target.id, replacedSnapshotId: prev?.id ?? null };
    },
    async unpublishSnapshot() {
      if (forceConflict) throw new PublishError("conflict");
      const active = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      if (!active) throw new PublishError("missing");
      active.status = "unpublished";
      active.deactivated_at = timestamp;
      active.cache_artifact_written = false;
      return { unpublishedSnapshotId: active.id, snapshotKey: active.snapshot_key };
    },
  };
  const storage = {
    async put(key, payload) { files.set(key, payload); },
    async get(key) { return files.get(key) ?? null; },
    async exists(key) { return files.has(key); },
    async remove(key) { files.delete(key); },
    async writeActivePointer() {},
    async removeActivePointer() {},
  };
  const deps = { auth, server, storage, revalidate: () => {}, now: () => new Date("2026-12-08T10:00:00Z") };

  // 1. Publish A
  const pubA = await publishSnapshot(deps, { changeSummary: "Publish A" });
  // 2. Update cms_private published to B & Publish B
  rowsByResource.get("articles")[0].title = "Release B";
  rowsByResource.get("pages")[0].title = "About B";
  const pubB = await publishSnapshot(deps, { changeSummary: "Publish B" });

  // 3. Roll back to A
  const rbA = await rollbackSnapshot(deps, { targetSnapshotId: pubA.snapshotId, changeSummary: "Back to A" });
  assert.equal(rbA.restoredSnapshotId, pubA.snapshotId);
  const activeAfterRb = await server.getActiveSnapshot();
  assert.equal(activeAfterRb.id, pubA.snapshotId);
  assert.ok(Date.parse(activeAfterRb.activated_at) > Date.parse(activeAfterRb.published_at));
  // Active snapshot still serves A, while cms_private published row remains B (documented divergence)
  assert.equal(JSON.parse(files.get(activeAfterRb.snapshot_key)).resources.articles[0].title, "Release A");
  assert.equal(rowsByResource.get("articles")[0].title, "Release B");

  // 4. Create new draft C and publish it
  const draftCId = makeId(901);
  rowsByResource.get("articles").push(makeRow("articles", 901, {
    slug: "story-a", title: "Release C", excerpt: "Excerpt C", category_id: makeId(11), featured: true, published_on: "2026-12-02",
  }, { state: "draft" }));
  const pubC = await publishSnapshot(deps, {
    changeSummary: "Publish C",
    selectedDrafts: [{ resource: "articles", id: draftCId }],
  });
  const payloadC = JSON.parse(files.get(pubC.snapshotKey));
  assert.equal(payloadC.resources.articles[0].title, "Release C");

  // 5. Unpublish state transitions:
  // Published -> Unpublished
  const unpub = await unpublishSnapshot(deps, { changeSummary: "Offline", expectedActiveSnapshotId: pubC.snapshotId });
  assert.equal(unpub.unpublishedSnapshotId, pubC.snapshotId);
  assert.equal(snapshots.get(pubC.snapshotId).status, "unpublished");

  // Stale expectedActiveSnapshotId -> conflict
  await assert.rejects(
    () => unpublishSnapshot(deps, { changeSummary: "Stale", expectedActiveSnapshotId: pubC.snapshotId }),
    { name: "PublishError", code: "conflict" },
  );

  // Unpublished -> Restored
  const restoredFromUnpub = await rollbackSnapshot(deps, { targetSnapshotId: pubC.snapshotId, changeSummary: "Restore unpublished" });
  assert.equal(restoredFromUnpub.restoredSnapshotId, pubC.snapshotId);
  assert.equal(snapshots.get(pubC.snapshotId).status, "active");

  // Concurrent unpublish lock conflict (P0001 -> conflict)
  forceConflict = true;
  await assert.rejects(
    () => unpublishSnapshot(deps, { changeSummary: "Concurrent", expectedActiveSnapshotId: pubC.snapshotId }),
    { name: "PublishError", code: "conflict" },
  );
  forceConflict = false;

  // Unpublished -> New publication
  await unpublishSnapshot(deps, { changeSummary: "Offline again", expectedActiveSnapshotId: pubC.snapshotId });
  const pubD = await publishSnapshot(deps, { changeSummary: "Republish fresh" });
  assert.equal(snapshots.get(pubD.snapshotId).status, "active");
});
