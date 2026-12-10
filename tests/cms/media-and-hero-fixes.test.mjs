import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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

const { editorFields } = await import("../../lib/cms/website-editor.ts");
const { writeWebsiteDraft } = await import("../../lib/cms/website-editor-http.ts");
const { writeMedia } = await import("../../lib/cms/media-http.ts");
const { ContentError } = await import("../../lib/cms/content.ts");

const origin = "https://cms.example.test";

function makePngBytes() {
  return Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jAgkAAAAASUVORK5CYII=", "base64");
}

function makeAuth(records = { pages: [], media: [] }) {
  const content = {
    async list(resource, state, filter = {}) {
      const rows = records[resource] ?? [];
      return rows.filter((r) => r.state === state && (!filter.id || r.id === filter.id));
    },
    async save(resource, values, target) {
      const rows = records[resource] ?? (records[resource] = []);
      if (target) {
        const idx = rows.findIndex((r) => r.id === target.id && r.state === "draft");
        if (idx === -1 || rows[idx].revision !== target.revision) throw new ContentError("conflict");
        rows[idx] = { ...rows[idx], ...values, revision: rows[idx].revision + 1 };
        return { id: rows[idx].id, revision: rows[idx].revision };
      }
      const existingDraft = rows.find((r) => r.state === "draft" && r.page_key && r.page_key === values.page_key);
      if (existingDraft) throw new ContentError("conflict");
      const created = {
        id: randomUUID(),
        state: "draft",
        revision: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...values,
      };
      rows.push(created);
      return { id: created.id, revision: created.revision };
    },
    async deleteDraft() {},
    async media() {
      return [];
    },
  };
  return {
    ...testAuth({ profile: { id: actorId, display_name: "Super Admin", role: "super_admin", is_active: true } }),
    content,
  };
}

test("website-editor: creating a draft from a published homepage returns X-CMS-Draft-Id and allows repeated saves without conflict", async () => {
  const heroMediaId = randomUUID();
  const publishedHomeId = randomUUID();
  const records = {
    media: [{ id: heroMediaId, state: "published", revision: 0, url: "https://cdn.example.test/forest-coast.webp", alt: "Forest coast", width: 1920, height: 960 }],
    pages: [{ id: publishedHomeId, state: "published", revision: 2, page_key: "home", title: "Home", visible: true, position: 0, hero_media_id: null }],
  };
  const auth = makeAuth(records);

  const firstRes = await writeWebsiteDraft(
    new Request(origin + "/api/admin/content/home", {
      method: "POST",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        kind: "page",
        title: "Home",
        hero_media_id: heroMediaId,
        visible: "true",
      }).toString(),
    }),
    "home",
    { origin, auth },
  );
  assert.equal(firstRes.status, 200);
  const createdId = firstRes.headers.get("X-CMS-Draft-Id");
  assert.equal(typeof createdId, "string");
  assert.notEqual(createdId, publishedHomeId);
  assert.deepEqual(await firstRes.json(), { revision: 0 });

  const secondRes = await writeWebsiteDraft(
    new Request(origin + "/api/admin/content/home", {
      method: "POST",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        kind: "page",
        id: createdId,
        revision: "0",
        seo_title: "Royal Castellane Holidays",
      }).toString(),
    }),
    "home",
    { origin, auth },
  );
  assert.equal(secondRes.status, 200);
  assert.equal(secondRes.headers.get("X-CMS-Draft-Id"), createdId);
  assert.deepEqual(await secondRes.json(), { revision: 1 });

  // Genuine stale revision conflict is still surfaced as 409
  const staleRes = await writeWebsiteDraft(
    new Request(origin + "/api/admin/content/home", {
      method: "POST",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        kind: "page",
        id: createdId,
        revision: "0",
        seo_title: "Stale edit",
      }).toString(),
    }),
    "home",
    { origin, auth },
  );
  assert.equal(staleRes.status, 409);
});

test("media upload returns 201 JSON with id and revision without redirect", async () => {
  const auth = makeAuth();
  const permitId = randomUUID();
  const mediaId = randomUUID();
  const form = new FormData();
  form.set("file", new File([makePngBytes()], "forest-coast.png", { type: "image/png" }));
  form.set("alt", "Kerala forest coast view");

  const res = await writeMedia(
    new Request(origin + "/api/admin/media", {
      method: "POST",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin" },
      body: form,
    }),
    {
      origin,
      auth,
      storage: {
        account: "test-cloud",
        async upload() {
          return {
            provider: "cloudinary",
            asset_id: "asset_1234567890123456",
            public_id: "royal-castellane/" + randomUUID(),
            cloud_name: "test-cloud",
            url: "https://res.cloudinary.com/test-cloud/image/upload/forest-coast.png",
            format: "png",
            resource_type: "image",
            width: 16,
            height: 16,
            byte_size: 33,
          };
        },
        async remove() {},
      },
      server: async (action) => {
        if (action === "budget") return permitId;
        if (action === "register") return { id: mediaId, revision: 0 };
        throw new Error("Unexpected action " + action);
      },
    },
    () => true,
  );

  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { id: mediaId, revision: 0 });
});

test("SEO and hero fields include clear guidance hints", () => {
  const fields = editorFields("page", "home", false);
  const byKey = Object.fromEntries(fields.map((f) => [f.key, f]));
  assert.ok(byKey.seo_title?.hint?.includes("Optional"));
  assert.ok(byKey.seo_description?.hint?.includes("Optional"));
  assert.ok(byKey.social_media_id?.hint?.includes("Optional"));
  assert.ok(byKey.hero_media_id?.hint?.includes("banner"));
});
