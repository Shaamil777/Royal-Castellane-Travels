import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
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

const { parseWrite } = await import("../../lib/cms/content-validation.ts");
const { assembleCandidateSnapshot, listPublishableDrafts, publishSnapshot, PublishError } = await import(
  "../../lib/cms/publish.ts"
);
const { handlePreviewRequest } = await import("../../lib/cms/preview-http.ts");
const { getPublicSiteLayoutView, getPublicHomeView, getPublicBlogIndexView } = await import(
  "../../lib/cms/public-content.ts"
);

const ORIGIN = "https://cms.example.test";
const ACTOR_ID = "10000000-0000-4000-8000-000000000001";

function makeAuth(role = "editor", aal = "aal2", tables = {}) {
  return {
    async identify() {
      return { id: ACTOR_ID, email: `${role}@example.test`, aal, hasPassword: true };
    },
    async findProfile() {
      return { id: ACTOR_ID, display_name: role, role, is_active: true };
    },
    content: {
      async list(resource, state) {
        return (tables[resource]?.[state] ?? []).map((r) => ({ ...r }));
      },
      async save() {
        throw new Error("unused");
      },
      async remove() {
        throw new Error("unused");
      },
    },
  };
}

function makeFixtureTables() {
  const pubMediaId = "20000000-0000-4000-8000-000000000001";
  const draftMediaId = "20000000-0000-4000-8000-000000000002";
  const catPubId = "30000000-0000-4000-8000-000000000001";
  const catDraftId = "30000000-0000-4000-8000-000000000002";
  const destPubId = "40000000-0000-4000-8000-000000000001";
  const destDraftSelectedId = "40000000-0000-4000-8000-000000000002";
  const destDraftUnselectedId = "40000000-0000-4000-8000-000000000003";
  const settingsDraftId = "50000000-0000-4000-8000-000000000001";
  const homePageDraftId = "60000000-0000-4000-8000-000000000001";
  const gallerySecDraftId = "70000000-0000-4000-8000-000000000001";
  const galleryItemDraftId = "80000000-0000-4000-8000-000000000001";
  const artDraftId = "90000000-0000-4000-8000-000000000001";
  const blockDraftId = "a0000000-0000-4000-8000-000000000001";

  const ts = "2026-12-08T00:00:00.000Z";
  const makeRow = (resource, id, state, values, revision = 0) => {
    const fields = parseWrite(resource, { position: 0, visible: true, ...values });
    assert.ok(fields, `Invalid fixture for ${resource}`);
    return {
      ...fields,
      id,
      state,
      revision,
      created_at: ts,
      updated_at: ts,
    };
  };

  return {
    ids: {
      pubMediaId,
      draftMediaId,
      catDraftId,
      destDraftSelectedId,
      destDraftUnselectedId,
      settingsDraftId,
      homePageDraftId,
      gallerySecDraftId,
      galleryItemDraftId,
      artDraftId,
      blockDraftId,
    },
    tables: {
      media: {
        published: [
          makeRow("media", pubMediaId, "published", {
            asset_key: "pub-img",
            url: "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/pub.webp",
            alt: "Published photo",
            width: 1200,
            height: 800,
            focal_x: 50,
            focal_y: 50,
          }),
        ],
        draft: [
          makeRow("media", draftMediaId, "draft", {
            position: 1,
            asset_key: "draft-img",
            url: "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/draft.webp",
            alt: "Draft photo",
            width: 1200,
            height: 800,
            focal_x: 40,
            focal_y: 60,
          }),
        ],
      },
      settings: {
        published: [],
        draft: [
          makeRow(
            "settings",
            settingsDraftId,
            "draft",
            {
              singleton: true,
              name: "Royal Castellane Custom",
              short_name: "Royal Castellane",
              tagline: "Curated Luxury Travel",
              location: "Kochi, Kerala",
              category: "Travel Agency",
              address: "Marine Drive, Kochi",
              email: "hello@royalcastellane.test",
              whatsapp_number: "919998887776",
              whatsapp_greeting: "Hello from CMS settings!",
              google_rating: 4.9,
              google_review_count: 250,
              google_reviews_url: "https://maps.google.com/?q=royal",
            },
            2,
          ),
        ],
      },
      phones: { published: [], draft: [] },
      navigation: { published: [], draft: [] },
      pages: {
        published: [],
        draft: [
          makeRow(
            "pages",
            homePageDraftId,
            "draft",
            { page_key: "home", title: "Home", hero_media_id: draftMediaId },
            1,
          ),
        ],
      },
      sections: {
        published: [],
        draft: [
          makeRow("sections", gallerySecDraftId, "draft", {
            page_id: homePageDraftId,
            section_key: "gallery",
            heading: "Curated Moments",
          }),
        ],
      },
      section_items: {
        published: [],
        draft: [
          makeRow("section_items", galleryItemDraftId, "draft", {
            section_id: gallerySecDraftId,
            item_key: "moment-1",
            label: "Backwaters Sunset",
            media_id: draftMediaId,
          }),
        ],
      },
      destinations: {
        published: [
          makeRow("destinations", destPubId, "published", {
            slug: "france",
            name: "France",
            description: "Published France",
            media_id: pubMediaId,
            href: "/contact#send-enquiry",
            region: "Europe",
            featured: true,
          }),
        ],
        draft: [
          makeRow(
            "destinations",
            destDraftSelectedId,
            "draft",
            {
              position: 1,
              slug: "switzerland",
              name: "Switzerland",
              description: "Selected draft Switzerland",
              media_id: draftMediaId,
              href: "/contact#send-enquiry",
              region: "Europe",
              featured: true,
              image_alt: "Swiss Alps",
            },
            1,
          ),
          makeRow("destinations", destDraftUnselectedId, "draft", {
            position: 2,
            slug: "unselected-island",
            name: "Unselected Secret Island",
            description: "Should NOT be published",
            media_id: pubMediaId,
            href: "/contact#send-enquiry",
            region: "Asia",
            featured: false,
          }),
        ],
      },
      leaders: { published: [], draft: [] },
      categories: {
        published: [
          makeRow("categories", catPubId, "published", { slug: "destinations", label: "Destinations" }),
        ],
        draft: [
          makeRow("categories", catDraftId, "draft", { position: 1, slug: "alpine-escapes", label: "Alpine Escapes" }),
        ],
      },
      articles: {
        published: [],
        draft: [
          makeRow(
            "articles",
            artDraftId,
            "draft",
            {
              slug: "winter-in-zermatt",
              title: "Winter in Zermatt",
              excerpt: "Alpine trains and chalet stays.",
              category_id: catDraftId,
              featured_media_id: draftMediaId,
              author_name: "Editorial",
              author_role: "Curator",
              reading_time: 4,
              featured: true,
              published_on: "2026-12-08",
            },
            1,
          ),
        ],
      },
      article_blocks: {
        published: [],
        draft: [
          makeRow("article_blocks", blockDraftId, "draft", {
            article_id: artDraftId,
            kind: "paragraph",
            body: "Scenic rail journeys across the Swiss Alps.",
          }),
        ],
      },
    },
  };
}

test("listPublishableDrafts and assembleCandidateSnapshot promote selected drafts and exclude unselected drafts", async () => {
  const { ids, tables } = makeFixtureTables();
  const auth = makeAuth("editor", "aal2", tables);

  const summary = await listPublishableDrafts(auth.content);
  assert.ok(summary.drafts.some((d) => d.id === ids.destDraftSelectedId && !d.hasPublishedCounterpart));
  assert.ok(summary.drafts.some((d) => d.id === ids.destDraftUnselectedId));

  // Select only Switzerland destination, settings, home page, and winter article (leave unselected-island out!)
  const candidate = await assembleCandidateSnapshot(auth.content, {
    selectedDrafts: [
      { resource: "destinations", id: ids.destDraftSelectedId },
      { resource: "settings", id: ids.settingsDraftId },
      { resource: "pages", id: ids.homePageDraftId },
      { resource: "articles", id: ids.artDraftId },
    ],
  });

  // Auto-included dependencies: draftMediaId, gallerySecDraftId, galleryItemDraftId, catDraftId, blockDraftId
  const promotedIds = new Set(candidate.promotedDrafts.map((d) => d.id));
  assert.equal(promotedIds.has(ids.draftMediaId), true);
  assert.equal(promotedIds.has(ids.gallerySecDraftId), true);
  assert.equal(promotedIds.has(ids.galleryItemDraftId), true);
  assert.equal(promotedIds.has(ids.catDraftId), true);
  assert.equal(promotedIds.has(ids.blockDraftId), true);
  // Unselected draft MUST NOT be promoted or present in snapshot
  assert.equal(promotedIds.has(ids.destDraftUnselectedId), false);
  assert.equal(
    candidate.payload.resources.destinations.some((d) => d.slug === "unselected-island"),
    false,
  );
  assert.equal(
    candidate.payload.resources.destinations.some((d) => d.slug === "switzerland"),
    true,
  );
  assert.equal(
    candidate.payload.resources.destinations.some((d) => d.slug === "france"),
    true,
  );

  // Verify public-content wiring with the assembled candidate snapshot
  const layout = await getPublicSiteLayoutView(candidate.payload);
  assert.equal(
    layout.whatsappUrl,
    "https://wa.me/919998887776?text=Hello%20from%20CMS%20settings!",
  );
  assert.equal(layout.agencyName, "Royal Castellane Custom");

  const home = await getPublicHomeView(candidate.payload);
  assert.deepEqual(home.home.gallery.heading.lines, ["Curated Moments"]);
  assert.equal(home.home.gallery.items.length, 1);
  assert.equal(home.home.gallery.items[0].alt, "Backwaters Sunset");
  assert.equal(home.hero.poster, "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/draft.webp");

  const blog = await getPublicBlogIndexView(candidate.payload);
  assert.ok(blog.categories.some((c) => c.slug === "alpine-escapes" && c.label === "Alpine Escapes"));
  assert.equal(blog.posts[0].category, "alpine-escapes");
});

test("publishSnapshot passes promotedDrafts only after storage verification and never promotes on failure", async () => {
  const { ids, tables } = makeFixtureTables();
  const auth = makeAuth("super_admin", "aal2", tables);
  const stored = new Map();
  let rpcPromoted = null;

  // 1. Storage failure aborts before RPC
  await assert.rejects(
    () =>
      publishSnapshot(
        {
          auth,
          server: {
            async getActiveSnapshot() {
              return null;
            },
            async getSnapshotById() {
              return null;
            },
            async listSnapshots() {
              return [];
            },
            async publishSnapshot() {
              throw new Error("should not reach DB");
            },
            async rollbackSnapshot() {
              throw new Error("unused");
            },
          },
          storage: {
            async put() {
              throw new Error("storage down");
            },
            async get() {
              return null;
            },
            async exists() {
              return false;
            },
            async remove() {},
          },
        },
        {
          changeSummary: "Fail before DB",
          selectedDrafts: [{ resource: "destinations", id: ids.destDraftSelectedId }],
        },
      ),
    (err) => err instanceof PublishError && err.code === "unavailable",
  );

  // 2. Successful publish forwards promotedDrafts atomically
  const res = await publishSnapshot(
    {
      auth,
      server: {
        async getActiveSnapshot() {
          return null;
        },
        async getSnapshotById() {
          return null;
        },
        async listSnapshots() {
          return [];
        },
        async publishSnapshot(input) {
          rpcPromoted = input.promotedDrafts ?? [];
          return { newSnapshotId: randomUUID(), supersededId: null };
        },
        async rollbackSnapshot() {
          throw new Error("unused");
        },
      },
      storage: {
        async put(k, v) {
          stored.set(k, v);
        },
        async get(k) {
          return stored.get(k) ?? null;
        },
        async exists(k) {
          return stored.has(k);
        },
        async remove(k) {
          stored.delete(k);
        },
      },
    },
    {
      changeSummary: "Publish Switzerland",
      selectedDrafts: [{ resource: "destinations", id: ids.destDraftSelectedId }],
    },
  );
  assert.ok(res.snapshotId);
  assert.equal(rpcPromoted.some((d) => d.id === ids.destDraftSelectedId), true);
  assert.equal(rpcPromoted.some((d) => d.id === ids.draftMediaId), true);
  assert.equal(rpcPromoted.some((d) => d.id === ids.destDraftUnselectedId), false);
});

test("handlePreviewRequest enforces same-origin and editor/super_admin role while allowing exit", async () => {
  let enabled = false;
  const makeReq = (body, origin = ORIGIN) =>
    new Request(`${ORIGIN}/api/admin/preview`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  // Foreign origin denied
  assert.equal(
    (
      await handlePreviewRequest(makeReq({ action: "enable" }, "https://evil.test"), {
        origin: ORIGIN,
        auth: makeAuth("editor", "aal2"),
        enableDraftMode: () => {
          enabled = true;
        },
        disableDraftMode: () => {
          enabled = false;
        },
      })
    ).status,
    403,
  );

  // Viewer denied
  assert.equal(
    (
      await handlePreviewRequest(makeReq({ action: "enable" }), {
        origin: ORIGIN,
        auth: makeAuth("viewer", "aal1"),
        enableDraftMode: () => {
          enabled = true;
        },
        disableDraftMode: () => {
          enabled = false;
        },
      })
    ).status,
    403,
  );
  assert.equal(enabled, false);

  // Editor allowed
  const ok = await handlePreviewRequest(makeReq({ action: "enable", redirectTo: "/blog" }), {
    origin: ORIGIN,
    auth: makeAuth("editor", "aal2"),
    enableDraftMode: () => {
      enabled = true;
    },
    disableDraftMode: () => {
      enabled = false;
    },
  });
  assert.equal(ok.status, 200);
  assert.equal(enabled, true);

  // Exit preview
  const exit = await handlePreviewRequest(makeReq({ action: "disable" }), {
    origin: ORIGIN,
    auth: null,
    enableDraftMode: () => {
      enabled = true;
    },
    disableDraftMode: () => {
      enabled = false;
    },
  });
  assert.equal(exit.status, 200);
  assert.equal(enabled, false);
});
