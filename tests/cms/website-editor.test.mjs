import assert from "node:assert/strict";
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
const { writeWebsiteDraft } = await import("../../lib/cms/website-editor-http.ts");
const { safeAdminPath } = await import("../../lib/cms/request-security.ts");

const origin = "http://127.0.0.1:3000";
const makeId = (serial) => "7e800000-0000-4000-8000-" + String(serial).padStart(12, "0");
function fixture(role = "editor", options = {}) {
  let sequence = 0;
  const records = new Map();
  const writes = [];
  const access = testAuth({
    profile: { id: actorId, display_name: "Fixture", role, is_active: options.active !== false },
    token: options.token,
  });
  const record = (kind, values, state = "draft") => {
    const id = makeId(++sequence);
    const fields = parseWrite(kind, { visible: true, position: 0, ...values });
    assert.ok(fields);
    records.set(id, { kind, row: {
      ...fields, id, revision: 0, state, created_at: "2026-12-05T00:00:00Z", updated_at: "2026-12-05T00:00:00Z",
    } });
    return id;
  };
  const content = createContentRepository(access, async (rpc, args) => {
    if (rpc === "cms_content_list") {
      const value = records.get(args.p_id);
      return { error: null, data: value?.kind === args.p_resource && value.row.state === args.p_state ? [value.row] : [] };
    }
    assert.equal(rpc, "cms_content_save");
    writes.push(args);
    if (options.failWrite) return { data: null, error: { code: options.failWrite } };
    const preexisting = records.get(args.p_id)?.row;
    if (preexisting && preexisting.revision !== args.p_expected_revision) return { data: null, error: { code: "40001" } };
    const id = args.p_id ?? record(args.p_resource, args.p_values);
    const value = records.get(id);
    if (preexisting) value.row = { ...value.row, ...args.p_values, revision: value.row.revision + 1 };
    return { data: value.row, error: null };
  });
  const auth = { ...access, content };
  const submit = (area, values, requestOrigin = origin) =>
    writeWebsiteDraft(new Request(origin + "/api/admin/content/" + area, {
      method: "POST", headers: { Origin: requestOrigin }, body: new URLSearchParams(values),
    }), area, { origin, auth });
  return { submit, record, writes, auth };
}

test("viewers, inactive staff and anonymous users cannot submit draft edits", async () => {
  for (const [role, options, expected] of [
    ["viewer", {}, 403], ["editor", { active: false }, 403], ["editor", { token: null }, 401],
  ]) {
    const { submit, writes } = fixture(role, options);
    assert.equal((await submit("home", { kind: "page", title: "Draft homepage" })).status, expected);
    assert.deepEqual(writes, []);
  }
  const { submit, writes } = fixture();
  assert.equal((await submit("home", { kind: "page", title: "Draft homepage" }, "https://foreign.example")).status, 403);
  assert.equal((await submit("home", { kind: "page", title: "Draft homepage" }, "null")).status, 403);
  assert.deepEqual(writes, []);
});

test("editors and Super Admins create typed page, section, item and settings drafts", async () => {
  const { submit, record, writes } = fixture();
  const resp = await submit("home", { kind: "page", title: "Draft homepage", seo_title: "Home", visible: "false" });
  assert.equal(resp.status, 200);
  assert.equal(resp.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await resp.json(), { revision: 0 });
  assert.equal(writes[0].p_values.page_key, "home");
  assert.equal(writes[0].p_values.visible, false);
  const home = record("pages", { page_key: "home", title: "Home" });
  const section = record("sections", { page_id: home, section_key: "hero", heading: "Hero" });
  assert.equal((await submit("home", {
    kind: "section", parent: home, section_key: "booking", position: "20", cta_label: "Enquire", cta_href: "/contact#send-enquiry",
  })).status, 200);
  assert.equal(writes[1].p_values.page_id, home);
  assert.equal(writes[1].p_values.position, 20);
  assert.equal((await submit("home", { kind: "item", parent: section, label: "Draft item", visible: "false" })).status, 200);
  assert.equal(writes[2].p_values.section_id, section);
  const admin = fixture("super_admin");
  assert.equal((await admin.submit("settings", {
    kind: "settings", name: "Draft settings", whatsapp_number: "919876543210", email: "desk@example.test",
  })).status, 200);
  assert.equal(admin.writes[0].p_values.singleton, true);
  assert.equal((await admin.submit("settings", { kind: "page", title: "Footer" })).status, 200);
  assert.equal(admin.writes[1].p_values.page_key, "footer");
  assert.equal((await admin.submit("settings", { kind: "navigation", placement: "footer", label: "About", href: "/about" })).status, 200);
  assert.equal((await admin.submit("settings", { kind: "phone", number: "+919876543210", display: "Office", is_primary: "true" })).status, 200);
});

test("patches preserve untouched fields, media, placement and shared settings", async () => {
  const { submit, record, writes } = fixture();
  const about = record("pages", { page_key: "about", title: "About", seo_title: "Original", hero_media_id: makeId(88) });
  const changed = await submit("about", { kind: "page", id: about, revision: "0", title: "Updated" });
  assert.deepEqual(await changed.json(), { revision: 1 });
  const page = writes[0].p_values;
  assert.equal(page.title, "Updated");
  assert.equal(page.seo_title, "Original");
  assert.equal(page.hero_media_id, makeId(88));

  const settings = record("settings", { singleton: true, name: "Existing site", address: "Old address", google_review_count: 27 });
  const contact = await submit("contact", { kind: "contact", id: settings, revision: "0", address: "New address" });
  assert.equal(contact.status, 200);
  assert.equal(writes[1].p_values.name, "Existing site");
  assert.equal(writes[1].p_values.google_review_count, 27);
  assert.equal(writes[1].p_values.address, "New address");

  const nav = record("navigation", { placement: "social", item_key: "profile", label: "Social link", href: "https://example.test/" });
  assert.equal((await submit("settings", { kind: "navigation", id: nav, revision: "0", label: "Profile" })).status, 200);
  assert.equal(writes[2].p_values.href, "https://example.test/");
  assert.equal(writes[2].p_values.placement, "social");

  assert.equal((await submit("about", { kind: "page", id: about, revision: "1", seo_title: "" })).status, 200);
  assert.equal(writes[3].p_values.seo_title, null);
  const itemParent = record("pages", { page_key: "home", title: "Home" });
  const section = record("sections", { page_id: itemParent, section_key: "gallery" });
  const item = record("section_items", { section_id: section, item_key: "photo", media_id: makeId(77) });
  assert.equal((await submit("home", { kind: "item", id: item, revision: "0", position: "40" })).status, 200);
  assert.equal(writes[4].p_values.media_id, makeId(77));
  assert.equal(writes[4].p_values.position, 40);
});

test("rejects stale or racing edits, mismatched parents, published rows, and forged fields", async () => {
  const { submit, record, writes } = fixture();
  const page = record("pages", { page_key: "about", title: "About" });
  const published = record("pages", { page_key: "home", title: "Live" }, "published");
  assert.equal((await submit("about", { kind: "page", id: page, revision: "1", title: "Overwritten" })).status, 409);
  assert.equal((await submit("home", { kind: "page", id: published, revision: "0", title: "No" })).status, 409);
  assert.equal((await submit("home", { kind: "section", parent: page, section_key: "hero" })).status, 400);
  assert.equal((await submit("settings", { kind: "navigation", placement: "unknown", label: "Social", href: "/contact" })).status, 400);
  assert.equal((await submit("home", { kind: "page", title: "Page", state: "published" })).status, 400);
  assert.equal((await submit("home", { kind: "page", title: "Page", hero_media_id: makeId(78) })).status, 400);
  assert.equal((await submit("home", "kind=page&title=A&title=B")).status, 400);
  assert.deepEqual(writes, []);
  const racing = fixture("editor", { failWrite: "40001" });
  const conflict = racing.record("pages", { page_key: "contact", title: "Contact" });
  assert.equal((await racing.submit("contact", { kind: "page", id: conflict, revision: "0", title: "Stale" })).status, 409);
  assert.equal(racing.writes[0].p_expected_revision, 0);
});

test("validates paired CTAs, approved targets, contact data, visibility and ordering", async () => {
  const { submit, record, writes } = fixture();
  const page = record("pages", { page_key: "contact", title: "Contact" });
  for (const [area, fields] of [
    ["contact", { kind: "section", parent: page, section_key: "intro", cta_label: "Visit" }],
    ["contact", { kind: "section", parent: page, section_key: "intro", cta_label: "Visit", cta_href: "https://unapproved.example" }],
    ["contact", { kind: "section", parent: page, section_key: "intro", cta_href: "javascript:alert(1)" }],
    ["contact", { kind: "section", parent: page, section_key: "intro", visible: "true-ish" }],
    ["contact", { kind: "section", parent: page, section_key: "intro", position: "-1" }],
    ["contact", { kind: "section", parent: page, section_key: "intro", heading: "<b>Unsupported markup</b>" }],
    ["settings", { kind: "settings", name: "Draft", whatsapp_number: "+919876543210" }],
    ["settings", { kind: "settings", name: "Draft", email: "invalid@" }],
  ]) {
    const response = await submit(area, fields);
    assert.equal(response.status, 400);
  }
  assert.deepEqual(writes, []);
  assert.equal(safeAdminPath("/admin/content/settings"), "/admin/content/settings");
  assert.equal(safeAdminPath("/admin/content/unknown"), "/admin");
});

test("supports Google rating settings, social navigation, section item keys, and footer page schema", async () => {
  const { submit, record, writes } = fixture("editor");
  const settingsRes = await submit("settings", {
    kind: "settings",
    name: "Royal Castellane Holidays",
    google_rating: "4.9",
    google_review_count: "120",
    google_reviews_url: "https://maps.google.com/?cid=12345",
  });
  assert.equal(settingsRes.status, 200);
  assert.equal(writes.at(-1).p_values.google_rating, 4.9);
  assert.equal(writes.at(-1).p_values.google_review_count, 120);
  assert.equal(writes.at(-1).p_values.google_reviews_url, "https://maps.google.com/?cid=12345");

  const socialRes = await submit("settings", {
    kind: "navigation",
    placement: "social",
    label: "Instagram",
    href: "https://instagram.com/royalcastellane",
    position: "1",
    visible: "true",
  });
  assert.equal(socialRes.status, 200);
  assert.equal(writes.at(-1).p_values.placement, "social");
  assert.equal(writes.at(-1).p_values.href, "https://instagram.com/royalcastellane");

  const homePage = record("pages", { page_key: "home", title: "Home" });
  const aboutSec = record("sections", { page_id: homePage, section_key: "about", position: 0, visible: true });
  const itemRes = await submit("home", {
    kind: "item",
    parent: aboutSec,
    item_key: "front",
    label: "Front card",
    position: "0",
    visible: "true",
  });
  assert.equal(itemRes.status, 200);
  assert.equal(writes.at(-1).p_values.item_key, "front");

  const footerPage = record("pages", { page_key: "footer", title: "Footer" });
  assert.equal((await submit("settings", { kind: "page", id: footerPage, revision: "0", seo_title: "Ignored" })).status, 400);
});
