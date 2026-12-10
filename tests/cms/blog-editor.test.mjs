import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { actorId, testAuth } from "./test-auth.mjs";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { writeBlogDraft } = await import("../../lib/cms/blog-editor-http.ts");
const { createContentRepository } = await import("../../lib/cms/content.ts");
const { parseWrite } = await import("../../lib/cms/content-validation.ts");
const { filteredArticles } = await import("../../lib/cms/blog-editor.ts");
const { safeAdminPath } = await import("../../lib/cms/request-security.ts");

const origin = "http://127.0.0.1:3000";
const idAt = (index) => "86000000-0000-4000-8000-" + String(index).padStart(12, "0");
const category = { slug: "fixture", label: "Fixture category" };
const article = { slug: "fixture-story", title: "Fixture Story", excerpt: "Fixture article excerpt", featured: false };
function fixture(role = "editor", settings = {}) {
  const reads = [];
  const writes = [];
  const rows = new Map();
  let sequence = 0;
  const auth = testAuth({ profile: { id: actorId, role, display_name: "Fixture", is_active: settings.active !== false }, token: settings.token });
  const seed = (resource, fields, state = "draft") => {
    const data = parseWrite(resource, { position: 0, visible: true, ...fields });
    assert.ok(data);
    const id = idAt(++sequence);
    rows.set(id, { resource, row: { ...data, id, state, revision: 0,
      created_at: "2026-12-05T00:00:00Z", updated_at: "2026-12-05T00:00:00Z",
    } });
    return id;
  };
  const content = createContentRepository(auth, async (name, args) => {
    if (name === "cms_content_list") {
      reads.push(args);
      return { error: null, data: [...rows.values()].filter((v) => v.resource === args.p_resource &&
        v.row.state === args.p_state && (!args.p_id || args.p_id === v.row.id)).map((v) => v.row) };
    }
    writes.push({ name, args });
    if (settings.error) return { data: null, error: { code: settings.error } };
    if (name === "cms_blog_draft_action") return { error: null, data: args.p_kind === "clone"
      ? { id: idAt(99), revision: 0 } : { deleted: true, revision: args.p_revision } };
    if (name === "cms_content_delete") return { error: null, data: null };
    if (args.p_id) {
      const current = rows.get(args.p_id).row;
      Object.assign(current, args.p_values, { revision: current.revision + 1 });
      return { error: null, data: current };
    }
    return { error: null, data: rows.get(seed(args.p_resource, args.p_values)).row };
  });
  const request = (resource, entries, from = origin) => writeBlogDraft(new Request(origin + "/api/admin/blog/" + resource, {
    method: "POST", headers: { Origin: from }, body: new URLSearchParams(entries),
  }), resource, { origin, auth: { ...auth, content } });
  return { request, seed, rows, reads, writes };
}

test("viewers cannot mutate or clone journal content and editor deletion is denied", async () => {
  for (const [role, options, status] of [["viewer", {}, 403], ["editor", { active: false }, 403], ["editor", { token: null }, 401]]) {
    const { request, reads, writes } = fixture(role, options);
    assert.equal((await request("categories", { kind: "save", ...category })).status, status);
    assert.equal((await request("articles", { kind: "clone", id: idAt(2), revision: "0" })).status, status);
    assert.deepEqual(reads, []);
    assert.deepEqual(writes, []);
  }
  const { request, writes } = fixture();
  assert.equal((await request("categories", { kind: "delete", id: idAt(2), revision: "0" })).status, 403);
  assert.equal((await request("articles", { kind: "save", ...article }, "https://other.example")).status, 403);
  assert.deepEqual(writes, []);
});

test("articles and categories can be authored as drafts, filtered, and updated without wiping unrelated metadata", async () => {
  const { request, rows, seed, writes } = fixture();
  const categoryResponse = await request("categories", { kind: "save", ...category, position: "14" });
  assert.equal(categoryResponse.status, 200);
  const { id: categoryId } = await categoryResponse.json();
  const cover = seed("media", { asset_key: "fixture-cover", url: "/assets/cover.webp", alt: "Fixture", width: 300, height: 240 }, "published");
  const response = await request("articles", { kind: "save", title: article.title, excerpt: article.excerpt, slug: article.slug,
    category_id: categoryId, featured_media_id: cover, featured: "true", published_on: "2026-02-01",
    reading_time: "4", author_name: "Fixture author", seo_title: "Fixture SEO",
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const { id } = await response.json();
  assert.equal(rows.get(id).row.state, "draft");
  assert.equal(rows.get(id).row.category_id, categoryId);
  assert.equal(rows.get(id).row.reading_time, 4);
  const edit = await request("articles", { kind: "save", id, revision: "0", title: "Revised fixture" });
  assert.deepEqual(await edit.json(), { id, revision: 1 });
  assert.equal(writes[2].args.p_values.featured_media_id, cover);
  assert.equal(writes[2].args.p_values.published_on, "2026-02-01");
  assert.equal(writes[2].args.p_values.seo_title, "Fixture SEO");
  assert.deepEqual(filteredArticles([rows.get(id).row], " FIXTURE AUTHOR ", "draft", categoryId).map((row) => row.id), [id]);
  assert.deepEqual(filteredArticles([rows.get(id).row], "fixture", "published", categoryId), []);
  assert.equal((await request("articles", { kind: "save", id, revision: "0", excerpt: "Stale" })).status, 409);
  assert.equal((await request("articles", { kind: "save", id, revision: "1", category_id: idAt(900) })).status, 400);
});

test("structured block types, order, images and plain-text constraints are enforced", async () => {
  const { request, seed, rows } = fixture();
  const categoryId = seed("categories", category);
  const parent = seed("articles", { ...article, category_id: categoryId });
  const publishedParent = seed("articles", { ...article, category_id: categoryId, published_on: "2026-02-01" }, "published");
  const mediaId = seed("media", { asset_key: "image", url: "/assets/image.webp", alt: "Image", width: 400, height: 300 });
  const submit = (block_type, vals) => request("blocks", { kind: "save", parent, block_type, ...vals });
  for (const [type, fields] of [
    ["paragraph", { body: "A plain paragraph", position: "30" }],
    ["heading", { body: "A heading", heading_level: "4", position: "10" }],
    ["list", { list_style: "numbered", items: "First\nSecond", position: "20" }],
    ["image", { media_id: mediaId, image_alt: "Alt text", image_width: "400", image_height: "300", caption: "A caption", position: "40" }],
  ]) assert.equal((await submit(type, fields)).status, 200);
  const blocks = [...rows.values()].filter((x) => x.resource === "article_blocks").map((x) => x.row);
  assert.deepEqual(blocks.map(({ position }) => position), [30, 10, 20, 40]);
  assert.equal(blocks[1].heading_level, 4);
  assert.deepEqual(blocks[2].items, ["First", "Second"]);
  assert.equal(blocks[3].image_alt, "Alt text");
  const moved = await request("blocks", { kind: "save", id: blocks[0].id, revision: "0", position: "5" });
  assert.equal(moved.status, 200);
  assert.deepEqual([...blocks].sort((a, b) => a.position - b.position).map(({ kind }) => kind), ["paragraph", "heading", "list", "image"]);
  assert.equal((await request("blocks", { kind: "save", id: blocks[0].id, revision: "0", position: "200" })).status, 409);
  for (const [type, fields] of [
    ["heading", { body: "Other", heading_level: "1" }], ["list", { list_style: "bullet", items: " \n " }],
    ["paragraph", { body: "<script>alert(1)</script>" }], ["paragraph", { body: "Text", caption: "Invalid" }],
    ["image", { media_id: mediaId, image_width: "400" }], ["image", { media_id: idAt(900) }],
  ]) assert.equal((await submit(type, fields)).status, 400);
  assert.equal((await request("blocks", { kind: "save", parent: publishedParent, block_type: "paragraph", body: "Forbidden" })).status, 400);
});

test("clone and article deletion use revision-checked RPC with a complete body snapshot", async () => {
  const { request, writes } = fixture("super_admin");
  const id = idAt(2);
  const response = await request("articles", { kind: "clone", id, revision: "0" });
  assert.deepEqual(await response.json(), { id: idAt(99), revision: 0 });
  assert.equal(writes[0].args.p_kind, "clone");
  const blockSnapshot = { [idAt(6)]: 2 };
  const removed = await request("articles", { kind: "delete", id, revision: "4", block_snapshot: JSON.stringify(blockSnapshot) });
  assert.deepEqual(writes[1], {
    name: "cms_blog_draft_action", args: { p_id: id, p_kind: "delete", p_revision: 4, p_blocks: blockSnapshot },
  });
  assert.deepEqual(await removed.json(), { revision: 4, deleted: true });
  assert.equal((await request("articles", { kind: "delete", id, revision: "4", block_snapshot: "[]" })).status, 400);
  assert.equal((await request("categories", { kind: "clone", id, revision: "0" })).status, 400);
  const related = fixture("super_admin", { error: "23503" });
  const conflict = await related.request("categories", { kind: "delete", id, revision: "0" });
  assert.equal(conflict.status, 409);
  assert.match((await conflict.json()).message, /in use/);
  assert.equal(safeAdminPath("/admin/blog/articles/" + id + "?state=published"), "/admin/blog/articles/" + id + "?state=published");
});

test("articles and categories support visibility updates for hiding published entries via drafts", async () => {
  const { request, seed, rows } = fixture("editor");
  const categoryId = seed("categories", category);
  const articleId = seed("articles", { ...article, category_id: categoryId });

  const hideCat = await request("categories", { kind: "save", id: categoryId, revision: "0", visible: "false" });
  assert.equal(hideCat.status, 200);
  assert.equal(rows.get(categoryId).row.visible, false);

  const hideArt = await request("articles", { kind: "save", id: articleId, revision: "0", visible: "false" });
  assert.equal(hideArt.status, 200);
  assert.equal(rows.get(articleId).row.visible, false);
});
