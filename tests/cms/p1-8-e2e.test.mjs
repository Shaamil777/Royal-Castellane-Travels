import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { NextRequest } from "next/server.js";

const nextCacheStub = `data:text/javascript,export function unstable_cache(fn) { return fn; } export function revalidateTag() {} export function revalidatePath() {}`;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/cache") return nextResolve(nextCacheStub, context);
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

const { handlePublishRequest, readPublishState, rollbackContent } = await import("../../lib/cms/publish-http.ts");
const {
  CURRENT_SCHEMA_VERSION,
  PublishError,
  publishSnapshot,
  rollbackSnapshot,
  sha256Hex,
} = await import("../../lib/cms/publish.ts");
const { writeWebsiteDraft } = await import("../../lib/cms/website-editor-http.ts");
const { writeCatalogueDraft } = await import("../../lib/cms/catalogue-editor-http.ts");
const { readActiveSnapshot } = await import("../../lib/cms/snapshot-reader.ts");
const { getPublicAboutView, getPublicBlogIndexView, getPublicBlogPostView, getPublicHomeView } = await import(
  "../../lib/cms/public-content.ts"
);
const { parseWrite } = await import("../../lib/cms/content-validation.ts");
const { roles: ADMIN_ROLES, permissions: ROLE_PERMISSIONS } = await import("../../lib/cms/permissions.ts");

const ORIGIN = "http://127.0.0.1:3000";
const TIMESTAMP = "2026-12-07T12:00:00Z";

function makeAdmin(role, overrides = {}) {
  return {
    id: randomUUID(),
    email: `${role}@example.test`,
    role,
    displayName: `Test ${role}`,
    isActive: true,
    permissions: ROLE_PERMISSIONS[role],
    revision: 0,
    ...overrides,
  };
}

function makeRequest(path, method = "GET", body, headers = {}) {
  return new NextRequest(`${ORIGIN}${path}`, {
    method,
    headers: {
      Origin: ORIGIN,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function createHarness() {
  const rows = new Map();
  const ensure = (r) => {
    if (!rows.has(r)) rows.set(r, []);
    return rows.get(r);
  };
  const seed = (resource, fields, id = randomUUID(), state = "published", revision = 0) => {
    const parsed = parseWrite(resource, { position: 0, visible: true, ...fields });
    assert.ok(parsed, `Invalid seed for ${resource}`);
    const row = { ...parsed, id, state, revision, created_at: TIMESTAMP, updated_at: TIMESTAMP };
    ensure(resource).push(row);
    return row;
  };

  const mediaId = randomUUID();
  const aboutPageId = randomUUID();
  const aboutSectionId = randomUUID();
  const contactPageId = randomUUID();
  const catId = randomUUID();
  const articleId = randomUUID();
  const blockId = randomUUID();
  const destId = randomUUID();

  seed("media", { asset_key: "hero-kerala", url: "/assets/images/royal-castellane/hero.webp", alt: "Kerala houseboat", width: 1200, height: 800 }, mediaId, "published");
  seed("pages", { page_key: "about", title: "About Us", seo_title: "About | V1", seo_description: "About V1 desc" }, aboutPageId, "published");
  seed("pages", { page_key: "contact", title: "Contact Us" }, contactPageId, "published");
  seed("sections", { page_id: aboutPageId, section_key: "intro", eyebrow: "Heritage", heading: "Crafted Journeys V1", body: "About body V1." }, aboutSectionId, "published");
  seed("destinations", { slug: "kerala-v1", name: "Kerala Backwaters", region: "India", description: "Calm waterways", href: "/contact", media_id: mediaId, featured: true }, destId, "draft");
  seed("categories", { slug: "kerala", label: "Kerala" }, catId, "published");
  seed("articles", { slug: "kerala-journal", title: "Journal Title V1", excerpt: "Excerpt V1", category_id: catId, featured_media_id: mediaId, featured: true, published_on: "2026-12-01" }, articleId, "published");
  seed("article_blocks", { article_id: articleId, kind: "paragraph", body: "Article body V1." }, blockId, "published");

  const snapshots = new Map();
  const storageFiles = new Map();
  const audits = [];
  let seq = 0;
  let revalidateCalls = 0;
  let failDbRpc = false;
  let failStorageRemove = false;
  let failRevalidate = false;
  let activeActor = makeAdmin("editor");

  const content = {
    async list(resource, state, query = {}) {
      const all = ensure(resource).filter((r) => r.state === state);
      return query.id ? all.filter((r) => r.id === query.id) : all;
    },
    async save(resource, values, expected) {
      const list = ensure(resource);
      const parsed = parseWrite(resource, values);
      assert.ok(parsed, `Invalid save values for ${resource}`);
      if (expected) {
        const idx = list.findIndex((r) => r.id === expected.id && r.state === "draft");
        assert.ok(idx >= 0, `Draft ${resource}:${expected.id} not found`);
        const current = list[idx];
        if (current.revision !== expected.revision) throw new Error("stale revision");
        const updated = { ...current, ...parsed, revision: current.revision + 1 };
        list[idx] = updated;
        return updated;
      }
      return seed(resource, parsed, randomUUID(), "draft");
    },
    async deleteDraft(resource, id, revision) {
      const list = ensure(resource);
      const idx = list.findIndex((r) => r.id === id && r.state === "draft");
      if (idx < 0) return false;
      if (revision !== undefined && list[idx].revision !== revision) throw new Error("stale revision");
      list.splice(idx, 1);
      return true;
    },
  };

  const auth = {
    content,
    async identify() {
      if (!activeActor) return null;
      return { id: activeActor.id, email: activeActor.email, aal: "aal2" };
    },
    async findProfile(userId) {
      if (!activeActor || activeActor.id !== userId) return null;
      return {
        id: activeActor.id,
        role: activeActor.role,
        is_active: activeActor.isActive,
        display_name: activeActor.displayName,
        revision: activeActor.revision,
      };
    },
  };

  const server = {
    async getActiveSnapshot() {
      return [...snapshots.values()].find((s) => s.status === "active") ?? null;
    },
    async getSnapshotById(id) {
      return snapshots.get(id) ?? null;
    },
    async getSnapshotByKey(key) {
      return [...snapshots.values()].find((snap) => snap.snapshot_key === key) ?? null;
    },
    async listSnapshots({ limit = 25, offset = 0 } = {}) {
      return [...snapshots.values()]
        .sort((a, b) => b.published_at.localeCompare(a.published_at) || b.id.localeCompare(a.id))
        .slice(offset, offset + limit);
    },
    async publishSnapshot(input) {
      if (failDbRpc) throw new PublishError("unavailable");
      const prev = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      if (prev) {
        prev.status = "superseded";
        prev.deactivated_at = new Date().toISOString();
      }
      seq += 1;
      const nowIso = new Date(Date.UTC(2026, 11, 7, 12, seq, 0)).toISOString();
      const id = randomUUID();
      snapshots.set(id, {
        id,
        snapshot_key: input.snapshotKey,
        snapshot_hash: input.snapshotHash,
        schema_version: input.schemaVersion,
        status: "active",
        published_by: input.actorId,
        change_summary: input.changeSummary,
        published_at: nowIso,
        activated_at: nowIso,
        deactivated_at: null,
        cache_artifact_written: true,
        created_at: nowIso,
      });
      audits.push({ action: "publish", snapshotId: id, actorId: input.actorId });
      return { newSnapshotId: id, supersededId: prev?.id ?? null };
    },
    async rollbackSnapshot(input) {
      if (failDbRpc) throw new PublishError("unavailable");
      const target = snapshots.get(input.targetSnapshotId);
      assert.ok(target);
      const prev = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      if (prev) {
        prev.status = "rolled_back";
        prev.deactivated_at = new Date().toISOString();
      }
      target.status = "active";
      target.activated_at = new Date().toISOString();
      target.deactivated_at = null;
      audits.push({ action: "rollback", snapshotId: target.id, actorId: input.actorId });
      return { restoredSnapshotId: target.id, replacedSnapshotId: prev?.id ?? null };
    },
  };

  const storage = {
    async put(key, payload) {
      storageFiles.set(key, payload);
    },
    async get(key) {
      return storageFiles.get(key) ?? null;
    },
    async exists(key) {
      return storageFiles.has(key);
    },
    async remove(key) {
      if (failStorageRemove) throw new Error("Simulated storage remove failure");
      storageFiles.delete(key);
    },
  };

  const revalidate = () => {
    revalidateCalls += 1;
    if (failRevalidate) throw new Error("Simulated revalidation failure");
  };

  return {
    ids: { mediaId, aboutPageId, aboutSectionId, articleId, destId },
    rows,
    snapshots,
    storageFiles,
    audits,
    content,
    auth,
    server,
    storage,
    revalidate,
    setActor(actor) {
      activeActor = actor;
    },
    setFailDbRpc(v) {
      failDbRpc = v;
    },
    setFailStorageRemove(v) {
      failStorageRemove = v;
    },
    setFailRevalidate(v) {
      failRevalidate = v;
    },
    getRevalidateCalls() {
      return revalidateCalls;
    },
    publishDeps() {
      return { origin: ORIGIN, auth, server, storage, revalidate };
    },
    editorDeps() {
      return { origin: ORIGIN, auth };
    },
    async readPublicSnapshot() {
      const res = await readActiveSnapshot({
        readActiveRow: () => server.getActiveSnapshot(),
        readSnapshotObject: (key) => storage.get(key),
      });
      return res.snapshot;
    },
  };
}

test("P1.8 full lifecycle: draft edit -> publish -> public view -> rollback -> repeat", async () => {
  const h = createHarness();
  const editor = makeAdmin("editor");
  h.setActor(editor);

  // A. Initial state: publish V1
  const pub1Res = await handlePublishRequest(
    makeRequest("/api/admin/publish", "POST", { kind: "publish", changeSummary: "Initial V1" }),
    h.publishDeps(),
  );
  assert.equal(pub1Res.status, 200);
  const pub1 = await pub1Res.json();
  assert.equal(h.getRevalidateCalls(), 1);

  let snap = await h.readPublicSnapshot();
  assert.ok(snap);
  let aboutView = await getPublicAboutView(snap);
  let homeView = await getPublicHomeView(snap);
  let blogView = await getPublicBlogIndexView(snap);
  assert.equal(aboutView.about.intro.heading, "Crafted Journeys V1");
  assert.equal(homeView.blogPosts[0].title, "Journal Title V1");
  assert.equal(blogView.posts[0].title, "Journal Title V1");

  // B. Draft editing through actual admin editor HTTP handler: must stay draft & not leak publicly
  const draftAboutPage = await h.content.save("pages", { page_key: "about", title: "About Us Draft", position: 0, visible: true });
  const draftSection = h.rows.get("sections").find((r) => r.id === h.ids.aboutSectionId);
  const draftClone = { ...draftSection, id: randomUUID(), page_id: draftAboutPage.id, state: "draft", revision: 0 };
  h.rows.get("sections").push(draftClone);

  const editDraftRes = await writeWebsiteDraft(
    new Request(`${ORIGIN}/api/admin/content/about`, {
      method: "POST",
      headers: { Origin: ORIGIN },
      body: new URLSearchParams({
        kind: "section",
        id: draftClone.id,
        revision: "0",
        eyebrow: "Heritage",
        heading: "Unpublished Draft Heading",
        body: "About body V1.",
      }),
    }),
    "about",
    h.editorDeps(),
  );
  assert.equal(editDraftRes.status, 200);

  // Publishing while change is still only a draft must NOT expose draft content
  const pubDraftCheckRes = await handlePublishRequest(
    makeRequest("/api/admin/publish", "POST", { kind: "publish", changeSummary: "Check draft isolation" }),
    h.publishDeps(),
  );
  assert.equal(pubDraftCheckRes.status, 200);
  const pubDraftCheck = await pubDraftCheckRes.json();
  snap = await h.readPublicSnapshot();
  assert.equal((await getPublicAboutView(snap)).about.intro.heading, "Crafted Journeys V1");

  // C. Publish updated published state (V2)
  const pubSectionRow = h.rows.get("sections").find((r) => r.id === h.ids.aboutSectionId && r.state === "published");
  pubSectionRow.heading = "Crafted Journeys V2";
  pubSectionRow.revision += 1;

  const pub2Res = await handlePublishRequest(
    makeRequest("/api/admin/publish", "POST", { kind: "publish", changeSummary: "Release V2" }),
    h.publishDeps(),
  );
  assert.equal(pub2Res.status, 200);
  const pub2 = await pub2Res.json();
  assert.notEqual(pub2.snapshotId, pub1.snapshotId);
  assert.equal(h.snapshots.get(pubDraftCheck.snapshotId)?.status, "superseded");
  assert.equal(h.snapshots.get(pub2.snapshotId)?.status, "active");

  snap = await h.readPublicSnapshot();
  assert.equal((await getPublicAboutView(snap)).about.intro.heading, "Crafted Journeys V2");
  const v2SnapshotBytes = h.storageFiles.get(pub2.snapshotKey);

  // D. Rollback to V1 via actual rollback handler
  const rb1Res = await rollbackContent(
    makeRequest("/api/admin/publish/rollback", "POST", { targetSnapshotId: pub1.snapshotId, changeSummary: "Rollback to V1" }),
    h.publishDeps(),
  );
  assert.equal(rb1Res.status, 200);
  assert.equal(h.snapshots.get(pub1.snapshotId)?.status, "active");
  assert.equal(h.snapshots.get(pub2.snapshotId)?.status, "rolled_back");
  // Rolled-back snapshot payload in storage was not mutated
  assert.equal(h.storageFiles.get(pub2.snapshotKey), v2SnapshotBytes);

  snap = await h.readPublicSnapshot();
  assert.equal((await getPublicAboutView(snap)).about.intro.heading, "Crafted Journeys V1");
  const postView = await getPublicBlogPostView("kerala-journal", snap);
  assert.equal(postView.post?.title, "Journal Title V1");

  // E. Repeatability: second draft/publish/rollback cycle (V3 -> Rollback to V1)
  pubSectionRow.heading = "Crafted Journeys V3";
  pubSectionRow.revision += 1;
  const pub3Res = await handlePublishRequest(
    makeRequest("/api/admin/publish", "POST", { kind: "publish", changeSummary: "Release V3", expectedActiveSnapshotId: pub1.snapshotId }),
    h.publishDeps(),
  );
  assert.equal(pub3Res.status, 200);
  snap = await h.readPublicSnapshot();
  assert.equal((await getPublicAboutView(snap)).about.intro.heading, "Crafted Journeys V3");

  const rb2Res = await rollbackContent(
    makeRequest("/api/admin/publish/rollback", "POST", { targetSnapshotId: pub1.snapshotId, changeSummary: "Restore V1 again" }),
    h.publishDeps(),
  );
  assert.equal(rb2Res.status, 200);
  snap = await h.readPublicSnapshot();
  assert.equal((await getPublicAboutView(snap)).about.intro.heading, "Crafted Journeys V1");

  const activeCount = [...h.snapshots.values()].filter((s) => s.status === "active").length;
  assert.equal(activeCount, 1);
  assert.equal(h.audits.length, 6);
  assert.equal(h.getRevalidateCalls(), 6);
});

test("P1.8 role & permission matrix across super_admin, editor, viewer, unauthenticated, and inactive admin", async () => {
  const h = createHarness();
  const rolesToTest = [
    {
      label: "super_admin",
      actor: makeAdmin("super_admin"),
      expected: { read: [200], publish: [200], rollback: [200], editDraft: [200], deleteDraft: [200] },
    },
    {
      label: "editor",
      actor: makeAdmin("editor"),
      expected: { read: [200], publish: [200], rollback: [200], editDraft: [200], deleteDraft: [403] },
    },
    {
      label: "viewer",
      actor: makeAdmin("viewer"),
      expected: { read: [200], publish: [403], rollback: [403], editDraft: [403], deleteDraft: [403] },
    },
    {
      label: "unauthenticated",
      actor: null,
      expected: { read: [401], publish: [401], rollback: [401], editDraft: [401], deleteDraft: [401] },
    },
    {
      label: "inactive_super_admin",
      actor: makeAdmin("super_admin", { isActive: false }),
      expected: { read: [403], publish: [403], rollback: [403], editDraft: [403], deleteDraft: [403] },
    },
  ];

  assert.equal(ADMIN_ROLES.length, 3);
  h.setActor(makeAdmin("super_admin"));
  const s1 = await (await handlePublishRequest(makeRequest("/api/admin/publish", "POST", { kind: "publish", changeSummary: "S1" }), h.publishDeps())).json();
  await handlePublishRequest(makeRequest("/api/admin/publish", "POST", { kind: "publish", changeSummary: "S2" }), h.publishDeps());

  for (const entry of rolesToTest) {
    h.setActor(entry.actor);

    const readRes = await readPublishState(h.publishDeps());
    assert.ok(entry.expected.read.includes(readRes.status), `${entry.label} read got ${readRes.status}`);
    if (readRes.status === 200) {
      const data = await readRes.json();
      if (entry.actor?.role === "viewer") {
        assert.ok(!data.history || data.history.length === 0, "Viewer must not receive publishing history");
      } else {
        assert.ok(data.history.length >= 2);
      }
    }

    const pubRes = await handlePublishRequest(
      makeRequest("/api/admin/publish", "POST", { kind: "publish", changeSummary: `By ${entry.label}` }),
      h.publishDeps(),
    );
    assert.ok(entry.expected.publish.includes(pubRes.status), `${entry.label} publish got ${pubRes.status}`);

    const rbRes = await rollbackContent(
      makeRequest("/api/admin/publish/rollback", "POST", { targetSnapshotId: s1.snapshotId, changeSummary: `RB ${entry.label}` }),
      h.publishDeps(),
    );
    assert.ok(entry.expected.rollback.includes(rbRes.status), `${entry.label} rollback got ${rbRes.status}`);

    const draftRow = await h.content.save("destinations", {
      slug: `draft-${randomUUID().slice(0, 8)}`,
      name: "Draft Dest",
      region: "India",
      description: "Draft description",
      href: "/contact",
      media_id: h.ids.mediaId,
      featured: false,
      position: 0,
      visible: true,
    });
    const editRes = await writeCatalogueDraft(
      new Request(`${ORIGIN}/api/admin/catalogue/destinations`, {
        method: "POST",
        headers: { Origin: ORIGIN },
        body: new URLSearchParams({
          kind: "save",
          id: draftRow.id,
          revision: String(draftRow.revision),
          name: "Updated Draft Dest",
          region: "India",
          description: "Updated draft description",
          href: "/contact",
          media_id: h.ids.mediaId,
        }),
      }),
      "destinations",
      h.editorDeps(),
    );
    assert.ok(entry.expected.editDraft.includes(editRes.status), `${entry.label} editDraft got ${editRes.status}`);

    const delRes = await writeCatalogueDraft(
      new Request(`${ORIGIN}/api/admin/catalogue/destinations`, {
        method: "POST",
        headers: { Origin: ORIGIN },
        body: new URLSearchParams({
          kind: "delete",
          id: draftRow.id,
          revision: String(editRes.status === 200 ? draftRow.revision + 1 : draftRow.revision),
        }),
      }),
      "destinations",
      h.editorDeps(),
    );
    assert.ok(entry.expected.deleteDraft.includes(delRes.status), `${entry.label} deleteDraft got ${delRes.status}`);
  }
});

test("P1.8 failure & cache matrix: storage-ok/db-fail, cleanup-fail, unpublished media, and non-revalidation on failure", async () => {
  const h = createHarness();
  const editor = makeAdmin("editor");
  h.setActor(editor);

  // Establish V1
  const pub1 = await publishSnapshot(h.publishDeps(), { changeSummary: "V1" });
  const initialRevalidates = h.getRevalidateCalls();
  assert.equal(initialRevalidates, 1);

  // 1. Storage write succeeds, DB RPC fails -> previous active snapshot remains intact, no revalidation triggered
  h.setFailDbRpc(true);
  await assert.rejects(
    () => publishSnapshot(h.publishDeps(), { changeSummary: "Should fail at DB" }),
    (err) => err.code === "unavailable",
  );
  assert.equal((await h.server.getActiveSnapshot())?.id, pub1.snapshotId);
  assert.equal(h.getRevalidateCalls(), initialRevalidates);
  h.setFailDbRpc(false);

  // 2. Rollback fails when DB unavailable -> no revalidation triggered
  const pub2 = await publishSnapshot(h.publishDeps(), { changeSummary: "V2" });
  const revAfterPub2 = h.getRevalidateCalls();
  h.setFailDbRpc(true);
  await assert.rejects(
    () => rollbackSnapshot(h.publishDeps(), { targetSnapshotId: pub1.snapshotId, changeSummary: "Should fail DB" }),
    (err) => err.code === "unavailable",
  );
  assert.equal((await h.server.getActiveSnapshot())?.id, pub2.snapshotId);
  assert.equal(h.getRevalidateCalls(), revAfterPub2);
  h.setFailDbRpc(false);

  // 3. Partial/failed storage cleanup when uploaded payload hash mismatches AND remove() throws
  const brokenDeps = h.publishDeps();
  brokenDeps.storage = {
    async put() {},
    async get() {
      return JSON.stringify({ corrupted: true });
    },
    async exists() {
      return true;
    },
    async remove() {
      throw new Error("Cleanup failed");
    },
  };
  await assert.rejects(
    () => publishSnapshot(brokenDeps, { changeSummary: "Bad hash + cleanup fail" }),
    (err) => err.code === "unavailable",
  );
  assert.equal(h.getRevalidateCalls(), revAfterPub2);

  // 4. DB commit succeeds even when cache revalidation fails -> accurate revalidated: false flag
  h.setFailRevalidate(true);
  const rbWithFailReval = await rollbackSnapshot(h.publishDeps(), {
    targetSnapshotId: pub1.snapshotId,
    changeSummary: "RB with reval fail",
  });
  assert.equal(rbWithFailReval.restoredSnapshotId, pub1.snapshotId);
  assert.equal(rbWithFailReval.revalidated, false);
  assert.equal((await h.server.getActiveSnapshot())?.id, pub1.snapshotId);
  h.setFailRevalidate(false);

  // 5. Unpublished/draft media referenced by published article is rejected before storage upload or DB RPC
  const draftMediaId = randomUUID();
  const draftMediaParsed = parseWrite("media", {
    asset_key: "draft-img",
    url: "/assets/images/royal-castellane/draft.webp",
    alt: "Draft image",
    width: 800,
    height: 600,
    position: 0,
    visible: true,
  });
  h.rows.get("media").push({
    ...draftMediaParsed,
    id: draftMediaId,
    state: "draft",
    revision: 0,
    created_at: TIMESTAMP,
    updated_at: TIMESTAMP,
  });
  const pubArticle = h.rows.get("articles").find((r) => r.id === h.ids.articleId);
  pubArticle.featured_media_id = draftMediaId;
  await assert.rejects(
    () => publishSnapshot(h.publishDeps(), { changeSummary: "Draft media ref" }),
    (err) => err.code === "invalid",
  );

  // Confirm sha256Hex integrity check matches
  const activePayload = h.storageFiles.get(pub1.snapshotKey);
  assert.equal(sha256Hex(activePayload), pub1.snapshotHash);
  assert.equal(pub1.schemaVersion, CURRENT_SCHEMA_VERSION);
});
