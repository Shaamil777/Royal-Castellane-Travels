import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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

const { BASE_SECURITY_HEADERS, HSTS_HEADER, REPORT_ONLY_CSP } = await import("../../lib/cms/security-headers.ts");
const { readTrustedSupabaseOrigin } = await import("../../lib/cms/auth/supabase.ts");
const { publishSnapshot, PublishError, sha256Hex } = await import("../../lib/cms/publish.ts");
const { parseWrite } = await import("../../lib/cms/content-validation.ts");
const { permissions } = await import("../../lib/cms/permissions.ts");
const nextConfig = (await import("../../next.config.ts")).default;

test("S1.1 HTTP security headers: base headers, Report-Only CSP, and HTTPS-only HSTS", async () => {
  const configured = await nextConfig.headers();
  assert.equal(configured.length, 2);

  const [baseRule, hstsRule] = configured;
  assert.equal(baseRule.source, "/:path*");
  const headerMap = Object.fromEntries(baseRule.headers.map((h) => [h.key, h.value]));

  assert.equal(headerMap["X-Content-Type-Options"], "nosniff");
  assert.equal(headerMap["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.equal(headerMap["X-Frame-Options"], "DENY");
  assert.ok(headerMap["Permissions-Policy"].includes("camera=()"));
  assert.equal(headerMap["Content-Security-Policy-Report-Only"], REPORT_ONLY_CSP);
  assert.equal(headerMap["Content-Security-Policy"], undefined);
  assert.equal(headerMap["Strict-Transport-Security"], undefined);

  assert.equal(hstsRule.source, "/:path*");
  assert.deepEqual(hstsRule.has, [{ type: "header", key: "x-forwarded-proto", value: "https" }]);
  assert.deepEqual(hstsRule.headers, [HSTS_HEADER]);
  assert.equal(BASE_SECURITY_HEADERS.some((h) => h.key === "Content-Security-Policy"), false);
});

function makePublishHarness() {
  const storageFiles = new Map();
  const snapshots = new Map();
  const actorId = randomUUID();
  const pageId = randomUUID();
  const pageRow = {
    ...parseWrite("pages", { page_key: "about", title: "About Us", position: 0, visible: true }),
    id: pageId,
    state: "published",
    revision: 0,
    created_at: "2026-12-07T12:00:00Z",
    updated_at: "2026-12-07T12:00:00Z",
  };

  return {
    storageFiles,
    snapshots,
    deps(serverOverrides = {}, storageOverrides = {}) {
      return {
        auth: {
          async identify() {
            return { id: actorId, email: "editor@example.test", aal: "aal2" };
          },
          async findProfile(id) {
            return id === actorId
              ? { id: actorId, role: "editor", is_active: true, display_name: "Editor", revision: 0, permissions: permissions.editor }
              : null;
          },
          content: {
            async list(resource, state) {
              return resource === "pages" && state === "published" ? [pageRow] : [];
            },
          },
        },
        server: {
          async getActiveSnapshot() {
            return [...snapshots.values()].find((s) => s.status === "active") ?? null;
          },
          async getSnapshotById(id) {
            return snapshots.get(id) ?? null;
          },
          async getSnapshotByKey(key) {
            return [...snapshots.values()].find((s) => s.snapshot_key === key) ?? null;
          },
          async listSnapshots() {
            return [...snapshots.values()];
          },
          async publishSnapshot() {
            throw new PublishError("conflict", "Concurrent lock");
          },
          async rollbackSnapshot() {
            throw new PublishError("unavailable");
          },
          ...serverOverrides,
        },
        storage: {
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
            storageFiles.delete(key);
          },
          ...storageOverrides,
        },
      };
    },
  };
}

test("S1.2 orphan cleanup: definite DB failure removes uploaded blob and preserves original error", async () => {
  const h = makePublishHarness();
  await assert.rejects(
    () =>
      publishSnapshot(
        h.deps(
          {
            async publishSnapshot() {
              throw new PublishError("conflict", "Concurrent publish");
            },
          },
          {
            async remove(key) {
              h.storageFiles.delete(key);
              throw new Error("Cleanup failed");
            },
          },
        ),
        { changeSummary: "Definite failure" },
      ),
    (err) => err instanceof PublishError && err.code === "conflict",
  );
  assert.equal(h.storageFiles.size, 0);
});

test("S1.2 orphan cleanup: ambiguous outcomes preserve objects for committed, unavailable, and late database results", async () => {
  const h = makePublishHarness();
  const committedId = randomUUID();

  // Case A: Ambiguous error ("unavailable"), but DB row WAS committed -> DO NOT remove object!
  await assert.rejects(
    () =>
      publishSnapshot(
        h.deps({
          async publishSnapshot(input) {
            h.snapshots.set(committedId, {
              id: committedId,
              snapshot_key: input.snapshotKey,
              snapshot_hash: input.snapshotHash,
              schema_version: input.schemaVersion,
              status: "active",
              published_by: input.actorId,
              change_summary: input.changeSummary,
              published_at: "2026-12-07T12:00:00Z",
              activated_at: "2026-12-07T12:00:00Z",
              deactivated_at: null,
              cache_artifact_written: true,
              created_at: "2026-12-07T12:00:00Z",
            });
            throw new PublishError("unavailable");
          },
        }),
        { changeSummary: "Committed on timeout" },
      ),
    (err) => err instanceof PublishError && err.code === "unavailable",
  );
  assert.equal(h.storageFiles.size, 1);

  // Case B: Ambiguous error AND DB verification itself fails -> DO NOT remove object!
  const h2 = makePublishHarness();
  await assert.rejects(
    () =>
      publishSnapshot(
        h2.deps({
          async publishSnapshot() {
            throw new PublishError("unavailable");
          },
          async getSnapshotByKey() {
            throw new PublishError("unavailable");
          },
        }),
        { changeSummary: "Verification unreachable" },
      ),
    (err) => err instanceof PublishError && err.code === "unavailable",
  );
  assert.equal(h2.storageFiles.size, 1);

  // Case C: A lookup before a late commit would see no row. The snapshot must survive.
  const h3 = makePublishHarness();
  let delayedCommit;
  let lookupCount = 0;
  await assert.rejects(
    () =>
      publishSnapshot(
        h3.deps({
          async publishSnapshot(input) {
            delayedCommit = () => h3.snapshots.set(committedId, {
              snapshot_key: input.snapshotKey,
              snapshot_hash: input.snapshotHash,
            });
            throw new PublishError("unavailable");
          },
          async getSnapshotByKey() {
            lookupCount += 1;
            return null;
          },
        }),
        { changeSummary: "Commit after timeout" },
      ),
    (err) => err instanceof PublishError && err.code === "unavailable",
  );
  assert.equal(lookupCount, 0);
  assert.equal(h3.snapshots.size, 0);
  assert.equal(h3.storageFiles.size, 1);
  delayedCommit();
  const committed = h3.snapshots.get(committedId);
  assert.equal(sha256Hex(h3.storageFiles.get(committed.snapshot_key)), committed.snapshot_hash);
});

test("S1.3 environment-driven Supabase origin validation accepts hosted HTTPS and loopback HTTP, rejects unsafe origins", () => {
  const baseEnv = {
    CMS_ORIGIN: "https://www.royalcastellane.com",
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key",
  };

  assert.equal(
    readTrustedSupabaseOrigin({ ...baseEnv, CMS_SUPABASE_URL: "https://my-project.supabase.co" }),
    "https://my-project.supabase.co",
  );
  assert.equal(
    readTrustedSupabaseOrigin({
      CMS_ORIGIN: "http://127.0.0.1:3000",
      CMS_SUPABASE_URL: "http://127.0.0.1:54321",
      CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key",
    }),
    "http://127.0.0.1:54321",
  );

  for (const badUrl of [
    "http://my-project.supabase.co",
    "https://my-project.supabase.co:444",
    "https://user:pass@my-project.supabase.co",
    "https://169.254.169.254",
    "https://10.0.0.1",
    "https://internal",
    "https://my-project.supabase.co/rest/v1",
    "https://my-project.supabase.co?foo=bar",
    "not-a-url",
  ]) {
    assert.equal(readTrustedSupabaseOrigin({ ...baseEnv, CMS_SUPABASE_URL: badUrl }), null, badUrl);
  }
});
