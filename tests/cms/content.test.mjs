import assert from "node:assert/strict";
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

const content = { slug: "kerala", name: "Kerala", href: "/contact", visible: true, position: 0 };
const destination = {
  id: targetId, state: "draft", revision: 0, created_at: "2026-12-05T00:00:00Z", updated_at: "2026-12-05T00:00:00Z",
  ...content, description: null, region: null, featured: null, media_id: null, image_alt: null, seo_title: null, seo_description: null, canonical_url: null,
  social_media_id: null,
};
const role = (name) => testAuth({ profile: { id: actorId, display_name: "Fixture", role: name, is_active: true } });

function fixture(auth, data = null, error = null) {
  const calls = [];
  const repository = createContentRepository(auth, async (name, args) => {
    calls.push({ name, args });
    return { data, error };
  });
  return { repository, calls };
}
const fails = (operation, code) => assert.rejects(operation, { name: "ContentError", code });

test("requires an active CMS session and denies draft access and writes to a viewer", async () => {
  const anon = fixture(testAuth({ token: null }));
  await fails(() => anon.repository.list("destinations", "published"), "unauthenticated");
  const viewer = fixture(role("viewer"), [{ ...destination, state: "published" }]);
  assert.equal((await viewer.repository.list("destinations", "published"))[0].id, targetId);
  await fails(() => viewer.repository.list("destinations", "draft"), "forbidden");
  await fails(() => viewer.repository.save("destinations", content), "forbidden");
  await fails(() => viewer.repository.deleteDraft("destinations", targetId, 0), "forbidden");
  assert.equal(viewer.calls.length, 1);
  assert.equal(anon.calls.length, 0);
});

test("rejects unknown fields, caller identity, unsafe URLs, invalid content shapes and unsafe query options", async () => {
  const { repository, calls } = fixture(role("editor"));
  for (const invalid of [
    { ...content, state: "published" }, { ...content, updated_by: actorId }, { ...content, name: "<b>HTML</b>" },
    { ...content, href: "//outside.example" }, { ...content, href: "/\\outside.example" },
    { ...content, href: "https://name@outside.example/" }, { ...content, href: "javascript:alert(1)" },
    { ...content, href: "mailto:test@example.test\n" }, { ...content, canonical_url: "mailto:test@example.test" }, { ...content, position: -1 }, { ...content, visible: "true" },
  ]) {
    await fails(() => repository.save("destinations", invalid), "invalid");
  }
  await fails(() => repository.save("article_blocks", { kind: "heading", article_id: targetId, body: "Test",
    heading_level: 1, visible: true, position: 0 }), "invalid");
  await fails(() => repository.save("article_blocks", { kind: "list", article_id: targetId, list_style: "bullet",
    items: ["Test", 0], visible: true, position: 0 }), "invalid");
  await fails(() => repository.list("admin_profiles", "published"), "invalid");
  await fails(() => repository.list("articles", "published", { limit: 51 }), "invalid");
  await fails(() => repository.list("articles", "published", { id: "bogus" }), "invalid");
  await fails(() => repository.save("destinations", content, { id: targetId, revision: -1 }), "invalid");
  assert.deepEqual(calls, []);
});

test("editors can create and update drafts while Super Admins alone can delete them", async () => {
  const editor = fixture(role("editor"), destination);
  assert.equal((await editor.repository.save("destinations", content)).id, targetId);
  assert.deepEqual(editor.calls[0], {
    name: "cms_content_save",
    args: { p_resource: "destinations", p_id: null, p_expected_revision: null, p_values: {
      ...content, description: null, region: null, featured: null, media_id: null, image_alt: null, seo_title: null, seo_description: null, canonical_url: null,
      social_media_id: null,
    } },
  });
  const edit = fixture(role("editor"), { ...destination, revision: 1 });
  await edit.repository.save("destinations", content, { id: targetId, revision: 0 });
  assert.equal(edit.calls[0].args.p_expected_revision, 0);
  await fails(() => edit.repository.deleteDraft("destinations", targetId, 0), "forbidden");
  const owner = fixture(role("super_admin"));
  await owner.repository.deleteDraft("destinations", targetId, 1);
  assert.equal(owner.calls[0].name, "cms_content_delete");
});

test("rejects malformed RPC results and translates database errors without leaking details", async () => {
  const wrongState = fixture(role("editor"), [destination]);
  await fails(() => wrongState.repository.list("destinations", "published"), "unavailable");
  const disallowedField = fixture(role("editor"), { ...destination, updated_by: actorId });
  await fails(() => disallowedField.repository.save("destinations", content), "unavailable");
  const conflict = fixture(role("editor"), null, { code: "40001", message: "private upstream detail" });
  await assert.rejects(() => conflict.repository.save("destinations", content), {
    name: "ContentError", code: "conflict", message: "CMS content request failed",
  });
});
