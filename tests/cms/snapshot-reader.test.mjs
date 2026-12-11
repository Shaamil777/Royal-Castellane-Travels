import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { actorId, testAuth } from "./test-auth.mjs";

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
  assemblePublishedSnapshot,
  CURRENT_SCHEMA_VERSION,
  publishSnapshot,
  rollbackSnapshot,
  SNAPSHOT_CACHE_TAG,
  SNAPSHOT_CACHE_TTL_SECONDS,
} = await import("../../lib/cms/publish.ts");
const {
  createCachedSnapshotReader,
  findSnapshotArticleBySlug,
  findSnapshotPage,
  getActiveSnapshot,
  getSnapshotResources,
  readActiveSnapshot,
  validateSnapshotPayload,
} = await import("../../lib/cms/snapshot-reader.ts");

const makeId = (n) => "9c100000-0000-4000-8000-" + String(n).padStart(12, "0");
const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");
const ts = "2026-12-07T10:00:00Z";

function makeSnapshotRow(id, key, payloadText, overrides = {}) {
  return {
    id,
    snapshot_key: key,
    snapshot_hash: sha256(payloadText),
    schema_version: CURRENT_SCHEMA_VERSION,
    status: "active",
    published_by: actorId,
    change_summary: "Release",
    published_at: ts,
    activated_at: ts,
    deactivated_at: null,
    cache_artifact_written: true,
    created_at: ts,
    ...overrides,
  };
}

function makeValidPayload(overrides = {}) {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    generatedAt: ts,
    resources: {
      media: [],
      settings: [],
      phones: [],
      navigation: [],
      pages: [{ id: makeId(10), position: 0, page_key: "home", title: "Home", hero_media_id: null, seo_title: null, seo_description: null, canonical_url: null, social_media_id: null }],
      sections: [],
      section_items: [],
      destinations: [],
      leaders: [],
      categories: [{ id: makeId(11), position: 0, slug: "kerala", label: "Kerala" }],
      articles: [
        {
          id: makeId(12),
          position: 0,
          slug: "kerala-journey",
          title: "Kerala Journey",
          excerpt: "Backwaters",
          category_id: makeId(11),
          featured_media_id: null,
          author_name: null,
          author_role: null,
          reading_time: null,
          featured: true,
          published_on: "2026-12-01",
          updated_on: null,
          seo_title: null,
          seo_description: null,
          canonical_url: null,
          social_media_id: null,
        },
      ],
      article_blocks: [],
    },
    ...overrides,
  };
}

const baseEnv = {
  CMS_ORIGIN: "http://127.0.0.1:3000",
  CMS_SUPABASE_URL: "http://127.0.0.1:54321",
  CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
  CMS_PUBLISH_SERVICE_KEY: "sb_secret_reader_service_key",
  CMS_SNAPSHOT_STORAGE_BUCKET: "cms-snapshots-test",
  CMS_SNAPSHOT_STORAGE_KEY: "sb_secret_reader_storage_key",
};

test("retrieves active snapshot, verifies SHA-256, and exposes typed helpers without credential leaks", async () => {
  const payload = makeValidPayload();
  const payloadText = JSON.stringify(payload);
  const key = "snapshots/snapshot-2026-12-07T10-00-00-000Z-aaaaaaaaaaaa.json";
  const row = makeSnapshotRow(makeId(1), key, payloadText);
  const fetchCalls = [];

  const result = await readActiveSnapshot({
    env: baseEnv,
    fetcher: async (url, init) => {
      fetchCalls.push({ url: url.toString(), init });
      assert.equal(init.redirect, "error");
      assert.deepEqual(init.next, { tags: [SNAPSHOT_CACHE_TAG], revalidate: SNAPSHOT_CACHE_TTL_SECONDS });

      if (url.pathname === "/rest/v1/snapshot_versions") {
        assert.equal(url.searchParams.get("status"), "eq.active");
        assert.equal(init.headers.apikey, baseEnv.CMS_PUBLISH_SERVICE_KEY);
        return Response.json([row]);
      }
      if (url.pathname === `/storage/v1/object/${baseEnv.CMS_SNAPSHOT_STORAGE_BUCKET}/${key}`) {
        assert.equal(url.origin, baseEnv.CMS_SUPABASE_URL);
        assert.equal(url.search, "");
        assert.equal(init.headers.get("apikey"), baseEnv.CMS_SNAPSHOT_STORAGE_KEY);
        assert.equal(init.headers.has("Authorization"), false);
        return new Response(payloadText, { status: 200 });
      }
      throw new Error("Unexpected URL: " + url.toString());
    },
  });

  assert.equal(result.ok, true);
  assert.equal(fetchCalls.length, 2);
  assert.equal(result.meta.snapshotId, row.id);
  assert.equal(result.meta.snapshotKey, key);
  assert.equal(Object.hasOwn(result.meta, "published_by"), false);

  const serializedResult = JSON.stringify(result);
  assert.equal(serializedResult.includes(baseEnv.CMS_PUBLISH_SERVICE_KEY), false);
  assert.equal(serializedResult.includes(baseEnv.CMS_SNAPSHOT_STORAGE_KEY), false);

  assert.equal(findSnapshotPage(result.snapshot, "home")?.title, "Home");
  assert.equal(findSnapshotArticleBySlug(result.snapshot, "kerala-journey")?.title, "Kerala Journey");
  assert.equal(getSnapshotResources(result.snapshot, "categories").length, 1);

  const active = await getActiveSnapshot({
    readActiveRow: async () => row,
    readSnapshotObject: async () => payloadText,
  });
  assert.equal(active?.schemaVersion, CURRENT_SCHEMA_VERSION);
});

test("handles missing active snapshots, missing storage files, and unconfigured environment safely", async () => {
  const noRow = await readActiveSnapshot({
    readActiveRow: async () => null,
    readSnapshotObject: async () => assert.fail("Storage should not be called"),
  });
  assert.deepEqual(noRow, { ok: false, reason: "missing", snapshot: null });
  assert.equal(await getActiveSnapshot({ readActiveRow: async () => null, readSnapshotObject: async () => null }), null);

  const key = "snapshots/snapshot-2026-12-07T10-00-00-000Z-bbbbbbbbbbbb.json";
  const row = makeSnapshotRow(makeId(2), key, JSON.stringify(makeValidPayload()));
  const missingFile = await readActiveSnapshot({
    readActiveRow: async () => row,
    readSnapshotObject: async () => null,
  });
  assert.deepEqual(missingFile, { ok: false, reason: "missing", snapshot: null });

  const unconfigured = await readActiveSnapshot({ env: {} });
  assert.deepEqual(unconfigured, { ok: false, reason: "unavailable", snapshot: null });
});

test("rejects corrupted snapshots, hash mismatches, and malformed JSON", async () => {
  const key = "snapshots/snapshot-2026-12-07T10-00-00-000Z-cccccccccccc.json";
  const validText = JSON.stringify(makeValidPayload());
  const row = makeSnapshotRow(makeId(3), key, validText);

  // Hash mismatch
  const tampered = await readActiveSnapshot({
    readActiveRow: async () => row,
    readSnapshotObject: async () => validText.replace("Kerala Journey", "Tampered Title"),
  });
  assert.deepEqual(tampered, { ok: false, reason: "corrupted", snapshot: null });

  // Malformed JSON (even if hash matches)
  const badJsonText = "{not-valid-json";
  const badJson = await readActiveSnapshot({
    readActiveRow: async () => makeSnapshotRow(makeId(4), key, badJsonText),
    readSnapshotObject: async () => badJsonText,
  });
  assert.deepEqual(badJson, { ok: false, reason: "corrupted", snapshot: null });

  // Missing required resource array (even if hash matches)
  const brokenShapeText = JSON.stringify({ schemaVersion: 1, generatedAt: ts, resources: { pages: [] } });
  const brokenShape = await readActiveSnapshot({
    readActiveRow: async () => makeSnapshotRow(makeId(5), key, brokenShapeText),
    readSnapshotObject: async () => brokenShapeText,
  });
  assert.deepEqual(brokenShape, { ok: false, reason: "corrupted", snapshot: null });
});

test("rejects unsupported schema versions at both metadata and payload levels", async () => {
  const key = "snapshots/snapshot-2026-12-07T10-00-00-000Z-dddddddddddd.json";
  const validText = JSON.stringify(makeValidPayload());

  const rowIncompatible = await readActiveSnapshot({
    readActiveRow: async () => makeSnapshotRow(makeId(6), key, validText, { schema_version: 99 }),
    readSnapshotObject: async () => assert.fail("Storage should not be fetched for incompatible DB row"),
  });
  assert.deepEqual(rowIncompatible, { ok: false, reason: "incompatible", snapshot: null });

  const payloadV2Text = JSON.stringify(makeValidPayload({ schemaVersion: 2 }));
  const payloadIncompatible = await readActiveSnapshot({
    readActiveRow: async () => makeSnapshotRow(makeId(7), key, payloadV2Text, { schema_version: 1 }),
    readSnapshotObject: async () => payloadV2Text,
  });
  assert.deepEqual(payloadIncompatible, { ok: false, reason: "incompatible", snapshot: null });
});

test("handles storage outages, timeouts, and redirects safely without leaking credentials", async () => {
  const key = "snapshots/snapshot-2026-12-07T10-00-00-000Z-eeeeeeeeeeee.json";
  const row = makeSnapshotRow(makeId(8), key, JSON.stringify(makeValidPayload()));

  const storageError = await readActiveSnapshot({
    env: baseEnv,
    fetcher: async (url) => {
      if (url.pathname === "/rest/v1/snapshot_versions") return Response.json([row]);
      return new Response("secret leak " + baseEnv.CMS_SNAPSHOT_STORAGE_KEY, { status: 503 });
    },
  });
  assert.deepEqual(storageError, { ok: false, reason: "unavailable", snapshot: null });

  const timeoutError = await readActiveSnapshot({
    env: baseEnv,
    fetcher: async (url) => {
      if (url.pathname === "/rest/v1/snapshot_versions") return Response.json([row]);
      throw new DOMException("Timed out", "TimeoutError");
    },
  });
  assert.deepEqual(timeoutError, { ok: false, reason: "unavailable", snapshot: null });

  const redirectError = await readActiveSnapshot({
    env: baseEnv,
    fetcher: async () => Response.redirect("https://evil.example/data", 307),
  });
  assert.deepEqual(redirectError, { ok: false, reason: "unavailable", snapshot: null });
});

test("only a confirmed unpublish suppresses historical fallback during an outage", async () => {
  const text = JSON.stringify(makeValidPayload());
  const key = "snapshots/snapshot-history.json";
  const history = makeSnapshotRow(makeId(70), key, text, { status: "superseded" });
  const storagePath = `/storage/v1/object/${baseEnv.CMS_SNAPSHOT_STORAGE_BUCKET}/${key}`;

  for (const situation of ["confirmed-unpublish", "metadata-outage", "active-storage-outage"]) {
    let historyRead = false;
    let unpublishChecked = false;
    const result = await readActiveSnapshot({
      env: baseEnv,
      fetcher: async (url, init) => {
        if (url.pathname === storagePath) {
          assert.equal(init.headers.get("apikey"), baseEnv.CMS_SNAPSHOT_STORAGE_KEY);
          return new Response(text);
        }
        if (url.searchParams.get("select") === "status") {
          unpublishChecked = true;
          return situation === "confirmed-unpublish"
            ? Response.json([{ status: "unpublished" }])
            : Response.json({ code: "outage" }, { status: 503 });
        }
        if (url.searchParams.get("status") === "eq.active") {
          return situation === "active-storage-outage"
            ? Response.json([{ ...history, status: "active", id: makeId(71), snapshot_key: "snapshots/snapshot-active.json" }])
            : Response.json({ code: "outage" }, { status: 503 });
        }
        if (url.pathname.endsWith("/snapshot-active.json")) {
          return Response.json({ code: "InternalError" }, { status: 503 });
        }
        assert.equal(url.searchParams.get("status"), "in.(superseded,rolled_back)");
        historyRead = true;
        return Response.json([history]);
      },
    });
    if (situation === "confirmed-unpublish") {
      assert.deepEqual(result, { ok: false, reason: "missing", snapshot: null });
      assert.equal(historyRead, false);
    } else {
      assert.equal(result.ok, true);
      assert.equal(result.meta.isFallback, true);
      assert.equal(result.meta.fallbackFromReason, "unavailable");
      assert.equal(historyRead, true);
    }
    assert.equal(unpublishChecked, situation !== "active-storage-outage");
  }
});

test("enforces draft isolation and rejects payloads containing draft or unpublished markers", async () => {
  const draftPayload = makeValidPayload();
  draftPayload.resources.articles[0].state = "draft";
  const draftText = JSON.stringify(draftPayload);
  const key = "snapshots/snapshot-2026-12-07T10-00-00-000Z-ffffffffffff.json";

  const rejectedDraft = await readActiveSnapshot({
    readActiveRow: async () => makeSnapshotRow(makeId(9), key, draftText),
    readSnapshotObject: async () => draftText,
  });
  assert.deepEqual(rejectedDraft, { ok: false, reason: "corrupted", snapshot: null });

  const hiddenPayload = makeValidPayload();
  hiddenPayload.resources.pages[0].visible = false;
  assert.deepEqual(validateSnapshotPayload(hiddenPayload), { ok: false, reason: "corrupted" });

  const internalFieldPayload = makeValidPayload();
  internalFieldPayload.resources.categories[0].updated_by = actorId;
  assert.deepEqual(validateSnapshotPayload(internalFieldPayload), { ok: false, reason: "corrupted" });
});

test("respects cache-tag invalidation and returns restored snapshot after rollback", async () => {
  const authBase = testAuth({
    profile: { id: actorId, display_name: "Publisher", role: "super_admin", is_active: true },
  });
  let articleTitle = "Release One";
  const catId = makeId(50);
  const artId = makeId(51);
  const content = createContentRepository(authBase, async (_name, args) => {
    if (args.p_state !== "published") return { error: null, data: [] };
    if (args.p_resource === "categories") {
      return {
        error: null,
        data: [
          {
            ...parseWrite("categories", { slug: "kerala", label: "Kerala", position: 0, visible: true }),
            id: catId,
            state: "published",
            revision: 0,
            created_at: ts,
            updated_at: ts,
          },
        ],
      };
    }
    if (args.p_resource === "articles") {
      return {
        error: null,
        data: [
          {
            ...parseWrite("articles", {
              slug: "guide",
              title: articleTitle,
              excerpt: "Summary",
              category_id: catId,
              featured: true,
              published_on: "2026-12-01",
              position: 0,
              visible: true,
            }),
            id: artId,
            state: "published",
            revision: 0,
            created_at: ts,
            updated_at: ts,
          },
        ],
      };
    }
    return { error: null, data: [] };
  });

  const files = new Map();
  const snapshots = new Map();
  let seq = 60;
  const tagCache = new Map();
  const revalidate = () => {
    tagCache.clear();
  };

  const storage = {
    put: async (k, body) => void files.set(k, body),
    get: async (k) => files.get(k) ?? null,
    exists: async (k) => files.has(k),
    remove: async (k) => void files.delete(k),
  };

  const server = {
    getActiveSnapshot: async () => {
      const row = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      return row ? { ...row } : null;
    },
    getSnapshotById: async (id) => snapshots.get(id) ?? null,
    listSnapshots: async () => [...snapshots.values()],
    publishSnapshot: async (input) => {
      const prev = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      if (prev) prev.status = "superseded";
      const id = makeId(++seq);
      snapshots.set(id, {
        id,
        snapshot_key: input.snapshotKey,
        snapshot_hash: input.snapshotHash,
        schema_version: input.schemaVersion,
        status: "active",
        published_by: input.actorId,
        change_summary: input.changeSummary,
        published_at: ts,
        activated_at: ts,
        deactivated_at: null,
        cache_artifact_written: false,
        created_at: ts,
      });
      return { newSnapshotId: id, supersededId: prev?.id ?? null };
    },
    rollbackSnapshot: async (input) => {
      const target = snapshots.get(input.targetSnapshotId);
      const prev = [...snapshots.values()].find((s) => s.status === "active") ?? null;
      if (prev) prev.status = "rolled_back";
      target.status = "active";
      return { restoredSnapshotId: target.id, replacedSnapshotId: prev?.id ?? null };
    },
  };

  const reader = createCachedSnapshotReader({
    readActiveRow: async () => {
      if (!tagCache.has("active-row")) {
        tagCache.set("active-row", await server.getActiveSnapshot());
      }
      return tagCache.get("active-row");
    },
    readSnapshotObject: async (k) => {
      if (!tagCache.has(k)) {
        tagCache.set(k, await storage.get(k));
      }
      return tagCache.get(k);
    },
  });

  const deps = {
    auth: { ...authBase, content },
    server,
    storage,
    revalidate,
  };

  // Publish v1
  const pub1 = await publishSnapshot(
    { ...deps, now: () => new Date("2026-12-07T10:01:00.000Z") },
    { changeSummary: "v1" },
  );
  const res1 = await reader.read();
  assert.equal(res1.ok, true, JSON.stringify(res1));
  const read1 = res1.snapshot;
  assert.equal(findSnapshotArticleBySlug(read1, "guide")?.title, "Release One");

  // Publish v2 without revalidation -> tagCache still serves v1 until revalidated
  articleTitle = "Release Two";
  const pub2 = await publishSnapshot(
    { ...deps, revalidate: undefined, now: () => new Date("2026-12-07T10:02:00.000Z") },
    { changeSummary: "v2" },
  );
  const staleBeforeRevalidate = await reader.get();
  assert.equal(findSnapshotArticleBySlug(staleBeforeRevalidate, "guide")?.title, "Release One");

  // Revalidate -> reader now serves v2
  revalidate();
  const read2 = await reader.get();
  assert.equal(findSnapshotArticleBySlug(read2, "guide")?.title, "Release Two");

  // Rollback to v1 -> revalidates and reader returns v1 again
  await rollbackSnapshot(deps, { targetSnapshotId: pub1.snapshotId, changeSummary: "Back to v1" });
  const readRestored = await reader.get();
  assert.equal(findSnapshotArticleBySlug(readRestored, "guide")?.title, "Release One");
  assert.notEqual(pub1.snapshotId, pub2.snapshotId);
});

test("Phase 2: last-known-good fallback handles missing/corrupt active, corrupt superseded, and explicit unpublish", async () => {
  const pV1 = makeValidPayload({ generatedAt: "2026-12-07T09:00:00Z" });
  pV1.resources.articles[0].title = "LKG V1";
  const tV1 = JSON.stringify(pV1);
  const kV1 = "snapshots/snapshot-2026-12-07T09-00-00-000Z-111111111111.json";
  const rV1 = makeSnapshotRow(makeId(101), kV1, tV1, { status: "superseded" });

  const pV2 = makeValidPayload({ generatedAt: "2026-12-07T10:00:00Z" });
  pV2.resources.articles[0].title = "Broken Latest Superseded";
  const tV2 = JSON.stringify(pV2);
  const kV2 = "snapshots/snapshot-2026-12-07T10-00-00-000Z-222222222222.json";
  const rV2 = makeSnapshotRow(makeId(102), kV2, tV2, { status: "superseded" });

  const pV3 = makeValidPayload({ generatedAt: "2026-12-07T11:00:00Z" });
  pV3.resources.articles[0].title = "Active V3";
  const tV3 = JSON.stringify(pV3);
  const kV3 = "snapshots/snapshot-2026-12-07T11-00-00-000Z-333333333333.json";
  const rV3 = makeSnapshotRow(makeId(103), kV3, tV3, { status: "active" });

  // 1. Missing active blob -> falls back to newest valid superseded (skipping corrupt rV2)
  const objects = new Map([
    [kV1, tV1],
    [kV2, "{corrupted-json"],
    [kV3, null],
  ]);
  const resMissing = await readActiveSnapshot({
    readActiveRow: async () => rV3,
    readFallbackRows: async () => [rV2, rV1],
    readSnapshotObject: async (key) => objects.get(key) ?? null,
  });
  assert.equal(resMissing.ok, true);
  assert.equal(resMissing.meta.isFallback, true);
  assert.equal(resMissing.meta.fallbackFromReason, "missing");
  assert.equal(resMissing.snapshot.resources.articles[0].title, "LKG V1");

  // 2. Corrupt active blob (hash mismatch) -> falls back to valid superseded
  objects.set(kV3, '{"tampered":true}');
  const resCorrupt = await readActiveSnapshot({
    readActiveRow: async () => rV3,
    readFallbackRows: async () => [rV1],
    readSnapshotObject: async (key) => objects.get(key) ?? null,
  });
  assert.equal(resCorrupt.ok, true);
  assert.equal(resCorrupt.meta.isFallback, true);
  assert.equal(resCorrupt.meta.fallbackFromReason, "corrupted");

  // 3. Storage timeout on active -> falls back if superseded is readable, else returns unavailable
  const resUnavailable = await readActiveSnapshot({
    readActiveRow: async () => rV3,
    readFallbackRows: async () => [rV1],
    readSnapshotObject: async () => {
      throw new Error("timeout");
    },
  });
  assert.deepEqual(resUnavailable, { ok: false, reason: "unavailable", snapshot: null });

  // 4. Explicitly unpublished -> does NOT fall back to superseded; returns missing (static baseline)
  const resUnpublished = await readActiveSnapshot({
    readActiveRow: async () => null,
    isExplicitlyUnpublished: async () => true,
    readFallbackRows: async () => [rV1],
    readSnapshotObject: async (key) => objects.get(key) ?? null,
  });
  assert.deepEqual(resUnpublished, { ok: false, reason: "missing", snapshot: null });
});
