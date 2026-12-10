import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { blogCategories, blogPosts } from "../../content/blog.ts";
import { testMediaDatabase } from "./media-postgres.mjs";
import { testEnquiryDatabase } from "./enquiry-postgres.mjs";

const bin = process.argv[2] ?? process.env.CMS_TEST_PG_BIN;
assert.ok(bin, "Pass the path to PostgreSQL 17 bin as the first argument");
const exe = (name) => join(bin, process.platform === "win32" ? name + ".exe" : name);
const root = realpathSync(tmpdir());
const directory = mkdtempSync(join(root, "rc-cms-content-"));
const data = join(directory, "data");
const passwordFile = join(directory, "fixture-password");
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^PG/i.test(name))),
  PGHOST: "127.0.0.1", PGHOSTADDR: "127.0.0.1", PGDATABASE: "postgres", PGUSER: "postgres",
  PGPASSWORD: randomBytes(24).toString("hex"), PGCONNECT_TIMEOUT: "5", PGCLIENTENCODING: "UTF8",
};
const probe = createServer();
await new Promise((ok, fail) => probe.once("error", fail).listen(0, "127.0.0.1", ok));
env.PGPORT = String(probe.address().port);
await new Promise((ok) => probe.close(ok));

const run = (name, args, options = {}) => execFileSync(exe(name), args, {
  env, encoding: "utf8", windowsHide: true, stdio: ["pipe", "pipe", "pipe"], ...options,
});
const args = ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"];
const sql = (source) => run("psql", args, { input: source }).trim();
const literal = (value) => "'" + value.replaceAll("'", "''") + "'";
const ids = Object.fromEntries(["super", "editor", "viewer", "inactive", "unassigned"].map(
  (role, index) => [role, "d0000000-0000-4000-8000-00000000000" + (index + 1)],
));
const as = (actor, method = "password", role = "authenticated") => "SET ROLE authenticated; SET request.jwt.claims = " +
  literal(JSON.stringify({ sub: ids[actor], role, amr: [{ method }], user_metadata: { role: "super_admin" } })) + ";";
const query = (kind, state = "draft", id = null) => "SELECT public.cms_content_list(" +
  [literal(kind), literal(state), id ? literal(id) : "NULL", 50, 0].join(",") + ");";
const write = (kind, input, id = null, revision = null) => "SELECT public.cms_content_save(" +
  [literal(kind), id ? literal(id) : "NULL", revision ?? "NULL", literal(JSON.stringify(input))].join(",") + ");";
const remove = (kind, id, revision) =>
  "SELECT public.cms_content_delete(" + [literal(kind), literal(id), revision].join(",") + ");";
const expectError = (source, code) =>
  assert.throws(() => sql(source), (error) => new RegExp("ERROR:\\s+" + code + "\\b").test(error.stderr));
const draft = (input) => ({ position: 0, visible: true, ...input });

function sqlProcess(source) {
  const child = spawn(exe("psql"), args, { env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  let out = "";
  let err = "";
  child.stdout.on("data", (chunk) => { out += chunk; });
  child.stderr.on("data", (chunk) => { err += chunk; });
  const done = new Promise((ok, fail) => {
    child.once("error", fail);
    child.once("close", (code) => ok({ code, out, err }));
  });
  child.stdin.end(source);
  return done;
}

let started = false;
try {
  writeFileSync(passwordFile, env.PGPASSWORD, { flag: "wx", mode: 0o600 });
  run("initdb", ["-D", data, "--username=postgres", "--auth=scram-sha-256", "--pwfile", passwordFile,
    "--no-locale", "--encoding=UTF8"]);
  run("pg_ctl", ["-D", data, "-l", join(directory, "server.log"), "-o",
    "-h 127.0.0.1 -p " + env.PGPORT, "-w", "start"], { timeout: 70000, stdio: "ignore" });
  started = true;

  sql(
    "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;" +
    "CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);" +
    "CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS " +
      "$$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;" +
    "CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;" +
    "GRANT USAGE ON SCHEMA auth TO authenticated;" +
    "INSERT INTO auth.users VALUES " + Object.values(ids).map((id) => "(" + literal(id) + ")").join(",") + ";"
  );

  for (const migration of [
    "20261204000000_cms_admin_profiles.sql",
    "20261204010000_cms_admin_security_hardening.sql",
    "20261205000000_cms_content_foundation.sql",
    "20261205010000_cms_blog_baseline.sql",
    "20261205020000_cms_enquiries.sql",
    "20261205030000_cms_catalogue_fields.sql",
    "20261205040000_cms_blog_drafts.sql",
    "20261205050000_cms_media_library.sql",
    "20261205060000_cms_media_rpc_hardening.sql",
    "20261205070000_cms_enquiry_replay_protection.sql",
  ]) {
    if (migration === "20261205070000_cms_enquiry_replay_protection.sql") {
      sql("SET ROLE service_role; SELECT public.cms_enquiry_submit(" +
        "'e0000000-0000-4000-8000-000000000000', 'Pre-upgrade fixture', '+12025550100'," +
        "NULL, NULL, NULL, NULL, NULL, 'contact');");
    }
    const path = fileURLToPath(new URL("../../supabase/migrations/" + migration, import.meta.url));
    run("psql", [...args, "-1", "-f", path]);
  }
  sql("INSERT INTO public.admin_profiles(id, display_name, role, is_active) VALUES " + [
    ["super", "super_admin", true], ["editor", "editor", true], ["viewer", "viewer", true], ["inactive", "editor", false],
  ].map(([name, role, active]) => "(" + [literal(ids[name]), literal(name), literal(role), active].join(",") + ")").join(",") + ";");

  assert.equal(sql("SELECT count(*) FROM pg_tables WHERE schemaname = 'cms_private' AND tablename LIKE 'content_%' AND rowsecurity;"), "13");
  assert.equal(sql("SELECT count(*) FROM pg_policies WHERE schemaname = 'cms_private' AND tablename LIKE 'content_%';"), "0");
  assert.equal(sql("SELECT count(*) FROM pg_class AS c JOIN pg_namespace AS n ON n.oid = c.relnamespace " +
    "WHERE n.nspname = 'cms_private' AND c.relkind = 'r' AND c.relname LIKE 'content_%' AND EXISTS " +
    "(SELECT FROM unnest(ARRAY['anon','authenticated','service_role']) AS role " +
    "WHERE has_table_privilege(role, c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'));"), "0");
  for (const dbRole of ["anon", "service_role"]) expectError("SET ROLE " + dbRole + ";" + query("articles", "published"), "42501");
  for (const role of ["inactive", "unassigned"]) expectError(as(role) + query("articles", "published"), "42501");
  expectError(as("editor", "otp") + query("articles", "published"), "42501");
  expectError(as("editor", "password", "service_role") + query("articles", "published"), "42501");
  expectError(as("super") + "SELECT * FROM cms_private.content_articles;", "42501");
  expectError(as("super") + "SELECT cms_private.content_actor('read');", "42501");
  expectError(as("viewer") + query("articles"), "42501");
  expectError(as("viewer") + "SELECT cms_rpc_private.cms_content_list('articles', 'draft', NULL, 10, 0);", "42501");
  expectError(as("super") + query("admin_profiles", "published"), "22023");
  console.log("PASS content RLS and grants, RPC isolation, trusted Auth method, and active-role enforcement");

  const articles = JSON.parse(sql(as("viewer") + query("articles", "published")));
  const categories = JSON.parse(sql(as("viewer") + query("categories", "published")));
  const media = JSON.parse(sql(as("viewer") + query("media", "published")));
  const blocks = JSON.parse(sql(as("viewer") + query("article_blocks", "published")));
  const original = blogPosts.filter((post) => post.status === "published");
  assert.deepEqual(articles.map((row) => row.slug), original.map((post) => post.slug));
  assert.deepEqual(categories.map(({ slug, label }) => ({ slug, label })), blogCategories);
  assert.equal(blocks.length, original.reduce((sum, post) => sum + post.content.length, 0));
  for (const [index, row] of articles.entries()) {
    const post = original[index];
    assert.equal(row.title, post.title);
    assert.equal(row.excerpt, post.excerpt);
    assert.equal(row.published_on, post.publishedAt);
    assert.equal(row.updated_on, post.updatedAt ?? null);
    assert.equal(row.author_name, post.author?.name ?? null);
    assert.equal(row.author_role, post.author?.role ?? null);
    assert.equal(row.reading_time, post.readingTime ?? null);
    assert.equal(row.featured, post.featured ?? false);
    assert.equal(row.seo_title, post.seoTitle ?? null);
    assert.equal(row.seo_description, post.seoDescription ?? null);
    assert.equal(categories.find((c) => c.id === row.category_id).slug, post.category);
    const cover = media.find((image) => image.id === row.featured_media_id);
    assert.equal(cover.url, post.featuredImage.src);
    assert.equal(cover.alt, post.featuredImage.alt);
    assert.equal(cover.width, post.featuredImage.width);
    assert.equal(cover.height, post.featuredImage.height);
    assert.equal(cover.focal_x, post.featuredImage.focal?.x ?? null);
    assert.equal(cover.focal_y, post.featuredImage.focal?.y ?? null);
    for (const [position, block] of blocks.filter((b) => b.article_id === row.id).entries()) {
      const content = post.content[position];
      assert.equal(block.position, position);
      assert.equal(block.kind, content.type);
      assert.equal(block.body, content.text ?? null);
      assert.equal(block.heading_level, content.level ?? null);
      assert.deepEqual(block.items, content.items ?? null);
      assert.equal(block.list_style, content.style ?? null);
      assert.equal(block.caption, content.caption ?? null);
      if (content.type === "image") {
        const image = media.find((asset) => asset.id === block.media_id);
        assert.equal(image.url, content.src);
        assert.equal(image.alt, content.alt);
        assert.equal(image.width, content.width);
        assert.equal(image.height, content.height);
      }
    }
  }
  console.log("PASS published baseline preserves all six slugs, category links, copy, cover media, and body blocks");

  const journal = (kind, id, revision, snapshot = null) => "SELECT public.cms_blog_draft_action(" +
    [literal(kind), literal(id), revision, snapshot === null ? "NULL" : literal(JSON.stringify(snapshot))].join(",") + ");";
  const published = articles[0];
  expectError(as("viewer") + journal("clone", published.id, 0), "42501");
  expectError(as("super") + journal("delete", published.id, 0, {}), "40001");
  const clone = JSON.parse(sql(as("editor") + journal("clone", published.id, 0)));
  expectError(as("editor") + journal("clone", published.id, 0), "23505");
  const [clonedArticle] = JSON.parse(sql(as("editor") + query("articles", "draft", clone.id)));
  const removeRecordFields = ({ id, state, revision, created_at, updated_at, article_id, ...fields }) => fields;
  assert.deepEqual(removeRecordFields(clonedArticle), removeRecordFields(published));
  const draftBlocks = JSON.parse(sql(as("editor") + query("article_blocks"))).filter((row) => row.article_id === clone.id);
  assert.deepEqual(draftBlocks.map(removeRecordFields), blocks.filter((row) => row.article_id === published.id).map(removeRecordFields));
  const beforeBlocks = Object.fromEntries(draftBlocks.map(({ id, revision }) => [id, revision]));
  expectError(as("editor") + journal("delete", clone.id, 0, beforeBlocks), "42501");
  const firstDraftBlock = draftBlocks[0];
  sql(as("editor") + write("article_blocks", { ...removeRecordFields(firstDraftBlock), article_id: clone.id, position: 100 }, firstDraftBlock.id, 0));
  expectError(as("super") + journal("delete", clone.id, 0, beforeBlocks), "40001");
  assert.equal(JSON.parse(sql(as("editor") + query("article_blocks"))).filter((row) => row.article_id === clone.id).length, draftBlocks.length);
  beforeBlocks[firstDraftBlock.id] = 1;
  assert.equal(JSON.parse(sql(as("super") + journal("delete", clone.id, 0, beforeBlocks))).deleted, true);
  assert.equal(JSON.parse(sql(as("editor") + query("articles", "draft", clone.id))).length, 0);
  assert.deepEqual(JSON.parse(sql(as("viewer") + query("articles", "published"))), articles);
  assert.deepEqual(JSON.parse(sql(as("viewer") + query("article_blocks", "published"))), blocks);

  const categoryDraft = JSON.parse(sql(as("editor") + write("categories", draft({ slug: "fixture-journal", label: "Fixture" }))));
  const journalDraft = JSON.parse(sql(as("editor") + write("articles", draft({
    slug: "fixture-journal", title: "Fixture", excerpt: "Fixture excerpt", category_id: categoryDraft.id, featured: false,
  }))));
  expectError(as("super") + remove("categories", categoryDraft.id, 0), "23503");
  const imageBlock = draft({ article_id: journalDraft.id, kind: "image", media_id: media[0].id, image_alt: "Fixture alt",
    image_width: 500, image_height: 400, caption: "Fixture caption", position: 20 });
  expectError(as("editor") + write("article_blocks", { ...imageBlock, image_height: null }), "23514");
  expectError(as("editor") + write("article_blocks", draft({ article_id: journalDraft.id, kind: "paragraph", body: "Text", image_alt: "No" })), "23514");
  const savedImage = JSON.parse(sql(as("editor") + write("article_blocks", imageBlock)));
  assert.equal(savedImage.image_width, 500);
  assert.equal(savedImage.image_height, 400);
  assert.equal(savedImage.image_alt, "Fixture alt");
  sql(as("super") + journal("delete", journalDraft.id, 0, { [savedImage.id]: 0 }) + remove("categories", categoryDraft.id, 0));
  console.log("PASS journal draft copies, article and block revisions, atomic deletion, image metadata, and category references");

  const entry = draft({ slug: "kerala", name: "Draft Kerala", href: "/contact" });
  expectError(as("viewer") + write("destinations", entry), "42501");
  expectError(as("editor") + write("destinations", { ...entry, state: "published" }), "22023");
  expectError(as("editor") + write("destinations", { ...entry, updated_by: ids.super }), "22023");
  expectError(as("editor") + write("destinations", { ...entry, visible: "true" }), "22023");
  expectError(as("editor") + write("destinations", { ...entry, href: "//example.test" }), "23514");
  expectError(as("editor") + write("destinations", { ...entry, name: "<b>Draft</b>" }), "23514");

  const saved = JSON.parse(sql(as("editor") + write("destinations", entry)));
  assert.equal(saved.state, "draft");
  assert.equal(saved.revision, 0);
  assert.equal(Object.hasOwn(saved, "updated_by"), false);
  assert.equal(sql("SELECT updated_by FROM cms_private.content_destinations WHERE id = " + literal(saved.id)), ids.editor);
  assert.deepEqual(JSON.parse(sql(as("viewer") + query("destinations", "published"))), []);
  assert.equal(JSON.parse(sql(as("editor") + query("destinations", "draft", saved.id)))[0].name, entry.name);
  const [first, second] = await Promise.all([
    sqlProcess(as("editor") + write("destinations", { ...entry, name: "First edit" }, saved.id, 0)),
    sqlProcess(as("super") + write("destinations", { ...entry, name: "Second edit" }, saved.id, 0)),
  ]);
  assert.equal([first, second].filter(({ code }) => code === 0).length, 1);
  assert.match([first, second].find(({ code }) => code !== 0).err, /ERROR:\s+40001/);
  expectError(as("editor") + remove("destinations", saved.id, 1), "42501");
  expectError(as("super") + remove("destinations", saved.id, 0), "40001");
  sql(as("super") + remove("destinations", saved.id, 1));
  assert.deepEqual(JSON.parse(sql(as("editor") + query("destinations"))), []);

  assert.deepEqual(JSON.parse(sql(as("editor") + query("leaders"))), []);
  const cover = media[0];
  const travelled = { ...entry, region: "Fixture region", featured: true, media_id: cover.id, image_alt: "Fixture specific alt" };
  const detailed = JSON.parse(sql(as("editor") + write("destinations", travelled)));
  assert.equal(detailed.region, travelled.region);
  assert.equal(detailed.featured, true);
  assert.equal(detailed.image_alt, travelled.image_alt);
  assert.equal(detailed.media_id, cover.id);
  expectError(as("editor") + write("destinations", { ...travelled, media_id: null }, detailed.id, 0), "23514");
  expectError(as("editor") + write("destinations", { ...travelled, featured: "true" }, detailed.id, 0), "22023");
  sql(as("super") + remove("destinations", detailed.id, 0));
  const publicId = sql("INSERT INTO cms_private.content_destinations (state, slug, name, href)" +
    " VALUES (\x27published\x27, \x27database-fixture\x27, \x27Fixture destination\x27, \x27/contact\x27) RETURNING id;");
  expectError(as("super") + remove("destinations", publicId, 0), "40001");
  assert.equal(JSON.parse(sql(as("viewer") + query("destinations", "published", publicId))).length, 1);
  const leader = draft({ slug: "sudheesh-kumar-valappil", name: "SUDHEESH KUMAR V", designation: "Director",
    image_id: cover.id, image_alt: "Fixture portrait alt" });
  expectError(as("viewer") + write("leaders", leader), "42501");
  const leaderRow = JSON.parse(sql(as("editor") + write("leaders", leader)));
  assert.equal(leaderRow.image_alt, "Fixture portrait alt");
  expectError(as("editor") + write("leaders", { ...leader, name: "Changed director name" }, leaderRow.id, 0), "23514");
  expectError(as("editor") + write("leaders", { ...leader, slug: "replacement", name: "Replacement" }, leaderRow.id, 0), "23514");
  expectError(as("editor") + write("leaders", { ...leader, image_id: null }, leaderRow.id, 0), "23514");
  const editedLeader = JSON.parse(sql(as("editor") + write("leaders", { ...leader, position: 20 }, leaderRow.id, 0)));
  assert.equal(editedLeader.position, 20);
  expectError(as("editor") + write("leaders", leader, leaderRow.id, 0), "40001");
  console.log("PASS catalogue fields, media constraints, protected director names, and published destination deletion denial");

  const phone = draft({ phone_key: "office", number: "+123456789", display: "+1 23456789", is_primary: true });
  sql(as("editor") + write("phones", phone));
  expectError(as("editor") + write("phones", { ...phone, phone_key: "other" }), "23505");
  const page = JSON.parse(sql(as("editor") + write("pages", draft({ page_key: "home", title: "Home" }))));
  const section = JSON.parse(sql(as("editor") + write("sections", draft({
    page_id: page.id, section_key: "gallery", heading: "Gallery",
  }))));
  const image = media[0];
  const item = JSON.parse(sql(as("editor") + write("section_items", draft({
    section_id: section.id, item_key: "photo", media_id: image.id,
  }))));
  assert.equal(item.media_id, image.id);
  expectError(as("super") + remove("pages", page.id, 0), "23503");
  expectError(as("super") + remove("sections", section.id, 0), "23503");
  sql(as("super") + remove("section_items", item.id, 0) + remove("sections", section.id, 0) + remove("pages", page.id, 0));

  const article = articles[0];
  const articleInput = draft({
    slug: article.slug, title: article.title, excerpt: article.excerpt, category_id: article.category_id, featured: false,
  });
  expectError(as("super") + write("articles", articleInput, article.id, 0), "40001");
  expectError(as("super") + remove("articles", article.id, 0), "40001");
  const articleDraft = JSON.parse(sql(as("editor") + write("articles", articleInput)));
  expectError(as("editor") + write("article_blocks", draft({ article_id: article.id, kind: "paragraph", body: "Test" })), "23503");
  expectError(as("editor") + write("article_blocks", draft({ article_id: articleDraft.id, kind: "heading", body: "Test" })), "23514");
  const block = JSON.parse(sql(as("editor") + write("article_blocks", draft({
    article_id: articleDraft.id, kind: "list", list_style: "numbered", items: ["Test"],
  }))));
  expectError(as("super") + remove("articles", articleDraft.id, 0), "23503");
  sql(as("super") + remove("article_blocks", block.id, 0) + remove("articles", articleDraft.id, 0));
  assert.equal(sql("SELECT count(*) FROM public.admin_profiles WHERE role = 'super_admin' AND is_active;"), "1");
  expectError(as("super") + "SELECT public.cms_update_admin_profile('" + ids.super + "', 'viewer', true, 0);", "23514");
  console.log("PASS validated draft CRUD, FK boundaries, concurrent revisions, immutable published content, and last-admin protection");
  await testMediaDatabase({ sql, as, expectError, sqlProcess, query, write, ids });
  await testEnquiryDatabase({ sql, as, expectError, sqlProcess, ids });
} finally {
  try {
    if (started) run("pg_ctl", ["-D", data, "-w", "-m", "fast", "stop"], { timeout: 70000 });
  } finally {
    assert.equal(dirname(resolve(directory)), root);
    rmSync(directory, { recursive: true, force: true, maxRetries: 5 });
  }
}
