import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { actorId, testAuth } from "./test-auth.mjs";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const source = resolve(specifier.slice(2) + ".ts");
      if (existsSync(source)) return nextResolve(pathToFileURL(source).href, context);
    }
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { writeCatalogueDraft } = await import("../../lib/cms/catalogue-editor-http.ts");
const { createContentRepository } = await import("../../lib/cms/content.ts");
const { parseWrite } = await import("../../lib/cms/content-validation.ts");
const { safeAdminPath } = await import("../../lib/cms/request-security.ts");
const { homeContent } = await import("../../content/home.ts");
const { leadershipContent } = await import("../../content/leadership.ts");

const origin = "http://127.0.0.1:3000";
const copy = { kind: "save", name: "Fixture destination", href: "/contact" };
function fixture(role = "editor", options = {}) {
  let sequence = 0;
  const records = new Map();
  const writes = [];
  const auth = testAuth({
    profile: { id: actorId, display_name: "Fixture", role, is_active: options.active !== false }, token: options.token,
  });
  function record(resource, fields, state = "draft") {
    const values = parseWrite(resource, { position: 0, visible: true, ...fields });
    assert.ok(values, "Fixture inputs satisfy the real validator");
    const id = "68000000-0000-4000-8000-" + String(++sequence).padStart(12, "0");
    records.set(id, { resource, row: { ...values, id, state, revision: 0,
      created_at: "2026-12-05T00:00:00Z", updated_at: "2026-12-05T00:00:00Z" } });
    return id;
  }
  const repository = createContentRepository(auth, async (name, args) => {
    if (name === "cms_content_list") {
      const entries = [...records.values()].filter(({ resource, row }) => resource === args.p_resource &&
        row.state === args.p_state && (!args.p_id || row.id === args.p_id)).map(({ row }) => row);
      return { error: null, data: entries.slice(args.p_offset, args.p_offset + args.p_limit) };
    }
    writes.push({ name, args });
    const current = records.get(args.p_id)?.row;
    if (args.p_id && (current?.state !== "draft" || current.revision !== args.p_expected_revision)) {
      return { data: null, error: { code: "40001" } };
    }
    if (name === "cms_content_delete") {
      records.delete(args.p_id);
      return { error: null, data: null };
    }
    if (current) {
      Object.assign(current, args.p_values, { revision: current.revision + 1 });
      return { error: null, data: current };
    }
    return { error: null, data: records.get(record(args.p_resource, args.p_values)).row };
  });
  const submit = (catalogue, values, from = origin) => writeCatalogueDraft(
    new Request(origin + "/api/admin/catalogue/" + catalogue, {
      method: "POST", headers: { Origin: from }, body: new URLSearchParams(values),
    }), catalogue, { origin, auth: { ...auth, content: repository } },
  );
  return { submit, record, writes, records };
}
const media = { asset_key: "fixture-cover", url: "/assets/cover.webp", alt: "Fixture reference", width: 300, height: 200 };

test("catalogue writes deny viewers, anonymous users and foreign origins; delete requires Super Admin", async () => {
  for (const [role, options, status] of [
    ["viewer", {}, 403], ["editor", { active: false }, 403], ["editor", { token: null }, 401],
  ]) {
    const fixtureAccess = fixture(role, options);
    assert.equal((await fixtureAccess.submit("destinations", copy)).status, status);
    assert.deepEqual(fixtureAccess.writes, []);
  }
  const { submit, record, writes } = fixture();
  const id = record("destinations", { slug: "fixture", name: "Fixture", href: "/contact" });
  assert.equal((await submit("destinations", copy, "https://foreign.example")).status, 403);
  assert.equal((await submit("destinations", { kind: "delete", id, revision: "0" })).status, 403);
  assert.deepEqual(writes, []);
});

test("catalogue drafts save featured, region and alt fields using existing media without changing shared media", async () => {
  const { submit, record, records, writes } = fixture();
  const mediaId = record("media", media, "published");
  const response = await submit("destinations", {
    ...copy, region: "Fixture region", media_id: mediaId, image_alt: "Fixture card alt", featured: "true", position: "12", visible: "false",
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { revision: 0 });
  const { p_values: values } = writes[0].args;
  assert.equal(values.slug, "fixture-destination");
  assert.equal(values.region, "Fixture region");
  assert.equal(values.media_id, mediaId);
  assert.equal(values.image_alt, "Fixture card alt");
  assert.equal(values.featured, true);
  assert.equal(values.position, 12);
  assert.equal(values.visible, false);
  assert.equal(records.get(mediaId).row.alt, media.alt);

  const leader = await submit("leadership", {
    kind: "save", name: "ABDUL SAMAD MK", designation: "Director", image_id: mediaId, image_alt: "Portrait alt",
  });
  assert.equal(leader.status, 200);
  assert.equal(writes[1].args.p_values.slug, "abdul-samad-muthassikavu");
  assert.equal(writes[1].args.p_values.biography, null);
});

test("updates preserve unrelated fields and approved director names, and reject stale or published writes", async () => {
  const { submit, record, records, writes } = fixture();
  const mediaId = record("media", media);
  const draftId = record("destinations", {
    slug: "fixture", name: "Fixture", href: "/contact", region: "Original region", featured: true,
    media_id: mediaId, image_alt: "Saved alt", seo_title: "Saved SEO",
  });
  const response = await submit("destinations", { kind: "save", id: draftId, revision: "0", position: "45" });
  assert.deepEqual(await response.json(), { revision: 1 });
  assert.equal(records.get(draftId).row.position, 45);
  for (const [key, value] of Object.entries({
    region: "Original region", featured: true, media_id: mediaId, image_alt: "Saved alt", seo_title: "Saved SEO",
  })) assert.equal(records.get(draftId).row[key], value);
  assert.equal((await submit("destinations", { kind: "save", id: draftId, revision: "0", name: "Stale" })).status, 409);

  const leader = record("leaders", { slug: "sudheesh-kumar-valappil", name: "SUDHEESH KUMAR V", designation: "Director" });
  assert.equal((await submit("leadership", { kind: "save", id: leader, revision: "0", name: "Changed name" })).status, 400);
  assert.equal((await submit("leadership", { kind: "save", id: leader, revision: "0", short_description: "Fixture update" })).status, 200);
  assert.equal(records.get(leader).row.name, "SUDHEESH KUMAR V");
  const published = record("destinations", { slug: "live", name: "Live", href: "/contact" }, "published");
  assert.equal((await submit("destinations", { kind: "save", id: published, revision: "0", visible: "false" })).status, 409);
  assert.equal(writes.length, 2);
});

test("destination deletion is draft-only, revision-checked and explicitly limited to that collection", async () => {
  const { submit, record, records, writes } = fixture("super_admin");
  const id = record("destinations", { slug: "fixture", name: "Fixture", href: "/contact" });
  const live = record("destinations", { slug: "published", name: "Fixture published", href: "/contact" }, "published");
  const leader = record("leaders", { slug: "fixture", name: "Fixture", designation: "Director" });
  assert.equal((await submit("leadership", { kind: "delete", id: leader, revision: "0" })).status, 400);
  assert.equal((await submit("destinations", { kind: "delete", id, revision: "0", name: "Unexpected" })).status, 400);
  assert.equal((await submit("destinations", { kind: "delete", id, revision: "1" })).status, 409);
  assert.equal((await submit("destinations", { kind: "delete", id: live, revision: "0" })).status, 409);
  const done = await submit("destinations", { kind: "delete", id, revision: "0" });
  assert.deepEqual(await done.json(), { revision: 0, deleted: true });
  assert.equal(records.has(id), false);
  assert.equal(records.has(live), true);
  assert.equal(records.has(leader), true);
  assert.equal(writes.length, 3);
});

test("rejects unapproved links, unknown refs, orphan alt text and forged fields", async () => {
  const { submit, writes } = fixture();
  for (const fields of [
    { href: "https://external.example" }, { href: "/unapproved" }, { image_alt: "Missing image" },
    { media_id: "invalid" }, { media_id: "88000000-0000-4000-8000-000000000001" }, { featured: "1" },
    { position: "-1" }, { state: "published" }, { slug: "caller-chosen" }, { description: "<img src=x>" },
  ]) assert.equal((await submit("destinations", { ...copy, ...fields })).status, 400);
  assert.equal((await submit("leadership", { kind: "save", name: "Abdul Samad MK", designation: "Director" })).status, 400);
  assert.equal(safeAdminPath("/admin/destinations"), "/admin/destinations");
  assert.equal(safeAdminPath("/admin/leadership"), "/admin/leadership");
  assert.deepEqual(writes, []);
});

test("the future-import baseline matches the current published cards and shared leadership, without invented copy", () => {
  const baseline = JSON.parse(readFileSync(new URL("../../docs/cms/catalogue-import-baseline.json", import.meta.url), "utf8"));
  assert.deepEqual(baseline.destinations.map(({ name, href, description, cover }) => ({ name, href, description, cover })),
    homeContent.destinations.items.map(({ name, href, description, image }) => ({ name, href, description: description ?? null, cover: image })));
  assert.deepEqual(baseline.destinations.map(({ position }) => position), homeContent.destinations.items.map((_, index) => index));
  assert.ok(baseline.destinations.every(({ featured, region }) => featured === null && region === null));
  assert.deepEqual(baseline.leadership.map(({ slug, name, designation, position, portrait, biography }) => ({
    slug, name, designation, position, portrait, biography,
  })), leadershipContent.members.map((row) => ({
    slug: row.id, name: row.name, designation: row.designation, position: row.displayOrder, portrait: row.image, biography: null,
  })));
});
