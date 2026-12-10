import assert from "node:assert/strict";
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

const { createContentRepository } = await import("../../lib/cms/content.ts");
const { isContentRow, normalizeContentRow } = await import("../../lib/cms/content-validation.ts");
const {
  addGalleryImageDraft,
  readGalleryWorkspace,
  removeGalleryImageDraft,
  reorderGalleryDraft,
  restoreGalleryImageDraft,
  updateGalleryImageDraft,
} = await import("../../lib/cms/gallery-editor.ts");
const { getGalleryHttp, postGalleryHttp } = await import("../../lib/cms/gallery-editor-http.ts");
const { getPublicHomeView } = await import("../../lib/cms/public-content.ts");
const { assembleCandidateSnapshot, listPublishableDrafts } = await import("../../lib/cms/publish.ts");
const { readWebsiteDraftStatus } = await import("../../lib/cms/website-editor-http.ts");

const NOW = "2026-12-10T10:00:00.000Z";
const ID = {
  actor: "10000000-0000-4000-8000-000000000001",
  homePagePub: "20000000-0000-4000-8000-000000000001",
  gallerySecPub: "30000000-0000-4000-8000-000000000001",
  imgA: "40000000-0000-4000-8000-000000000001",
  imgB: "40000000-0000-4000-8000-000000000002",
  imgC: "40000000-0000-4000-8000-000000000003",
  imgD: "40000000-0000-4000-8000-000000000004",
  imgE: "40000000-0000-4000-8000-000000000005",
  heroImg: "40000000-0000-4000-8000-000000000006",
  heroVid: "40000000-0000-4000-8000-000000000007",
  itemA: "50000000-0000-4000-8000-000000000001",
  itemB: "50000000-0000-4000-8000-000000000002",
  itemC: "50000000-0000-4000-8000-000000000003",
  itemD: "50000000-0000-4000-8000-000000000004",
};

function makeAuth(role = "super_admin") {
  return {
    identify: async () => ({ id: ID.actor, email: "admin@royalcastellane.com" }),
    findProfile: async () => ({ id: ID.actor, role, is_active: true, display_name: "Admin" }),
  };
}

function makeMediaRow(id, key, url, alt, state = "published") {
  return {
    id,
    state,
    revision: 0,
    created_at: NOW,
    updated_at: NOW,
    position: 0,
    visible: true,
    asset_key: key,
    url,
    alt,
    width: 1200,
    height: 1500,
    focal_x: null,
    focal_y: null,
    responsive_url: null,
    responsive_width: null,
  };
}

function makeMemoryRepo({ legacyPages = false, role = "super_admin" } = {}) {
  let seq = 10;
  const nextUuid = () => `90000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

  const store = {
    media: [
      makeMediaRow(ID.imgA, "gal-a", "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/a.webp", "Image A"),
      makeMediaRow(ID.imgB, "gal-b", "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/b.webp", "Image B"),
      makeMediaRow(ID.imgC, "gal-c", "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/c.webp", "Image C"),
      makeMediaRow(ID.imgD, "gal-d", "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/d.webp", "Image D"),
      makeMediaRow(ID.imgE, "gal-e", "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/e.webp", "Image E", "draft"),
      makeMediaRow(ID.heroImg, "hero-img", "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/hero.webp", "Hero Poster"),
      makeMediaRow(ID.heroVid, "hero-vid", "https://res.cloudinary.com/demo/video/upload/v1/royal-castellane/hero.mp4", "Hero Video", "draft"),
    ],
    settings: [],
    phones: [],
    navigation: [],
    pages: [
      legacyPages
        ? {
            id: ID.homePagePub,
            state: "published",
            revision: 0,
            created_at: NOW,
            updated_at: NOW,
            position: 0,
            visible: true,
            page_key: "home",
            title: "Royal Castellane Holidays",
            hero_media_id: ID.heroImg,
            seo_title: null,
            seo_description: null,
            canonical_url: null,
            social_media_id: null,
          }
        : {
            id: ID.homePagePub,
            state: "published",
            revision: 0,
            created_at: NOW,
            updated_at: NOW,
            position: 0,
            visible: true,
            page_key: "home",
            title: "Royal Castellane Holidays",
            hero_media_id: ID.heroImg,
            hero_video_media_id: null,
            hero_video_enabled: false,
            seo_title: null,
            seo_description: null,
            canonical_url: null,
            social_media_id: null,
          },
    ],
    sections: [
      {
        id: ID.gallerySecPub,
        state: "published",
        revision: 0,
        created_at: NOW,
        updated_at: NOW,
        position: 40,
        visible: true,
        page_id: ID.homePagePub,
        section_key: "gallery",
        eyebrow: null,
        heading: "See Our Travel Photography",
        subheading: null,
        body: null,
        cta_label: null,
        cta_href: null,
        secondary_label: null,
        secondary_href: null,
      },
    ],
    section_items: [
      { id: ID.itemA, state: "published", revision: 0, created_at: NOW, updated_at: NOW, position: 10, visible: true, section_id: ID.gallerySecPub, item_key: "gallery-a", label: "Image A", body: null, href: null, media_id: ID.imgA },
      { id: ID.itemB, state: "published", revision: 0, created_at: NOW, updated_at: NOW, position: 20, visible: true, section_id: ID.gallerySecPub, item_key: "gallery-b", label: "Image B", body: null, href: null, media_id: ID.imgB },
      { id: ID.itemC, state: "published", revision: 0, created_at: NOW, updated_at: NOW, position: 30, visible: true, section_id: ID.gallerySecPub, item_key: "gallery-c", label: "Image C", body: null, href: null, media_id: ID.imgC },
      { id: ID.itemD, state: "published", revision: 0, created_at: NOW, updated_at: NOW, position: 40, visible: true, section_id: ID.gallerySecPub, item_key: "gallery-d", label: "Image D", body: null, href: null, media_id: ID.imgD },
    ],
    destinations: [],
    leaders: [],
    categories: [],
    articles: [],
    article_blocks: [],
  };

  const auth = makeAuth(role);
  const rpc = async (name, args) => {
    if (name === "cms_content_list") {
      const list = store[args.p_resource] ?? [];
      const filtered = list.filter((r) => r.state === args.p_state && (!args.p_id || r.id === args.p_id));
      return { data: filtered.slice(args.p_offset, args.p_offset + args.p_limit), error: null };
    }
    if (name === "cms_content_save") {
      // Mirror 20261205060000_cms_media_rpc_hardening.sql: cms_content_save forbids 'media'
      if (args.p_resource === "media") {
        return { data: null, error: { code: "42501" } };
      }
      if (legacyPages && args.p_resource === "pages" && ("hero_video_media_id" in args.p_values || "hero_video_enabled" in args.p_values)) {
        return { data: null, error: { code: "22023" } };
      }
      const list = store[args.p_resource];
      if (args.p_id) {
        const idx = list.findIndex((r) => r.id === args.p_id && r.state === "draft");
        if (idx === -1 || list[idx].revision !== args.p_expected_revision) return { data: null, error: { code: "40001" } };
        const updated = { ...list[idx], ...args.p_values, revision: list[idx].revision + 1, updated_at: NOW };
        list[idx] = updated;
        return { data: updated, error: null };
      }
      const created = { id: nextUuid(), state: "draft", revision: 0, created_at: NOW, updated_at: NOW, ...args.p_values };
      list.push(created);
      return { data: created, error: null };
    }
    if (name === "cms_content_delete") {
      const list = store[args.p_resource];
      const idx = list.findIndex((r) => r.id === args.p_id && r.state === "draft" && r.revision === args.p_expected_revision);
      if (idx === -1) return { data: null, error: { code: "40001" } };
      list.splice(idx, 1);
      return { data: { deleted: true }, error: null };
    }
    return { data: null, error: { code: "42501" } };
  };

  const repo = createContentRepository(auth, rpc);
  return { auth: { ...auth, content: repo }, repo, store };
}

test("pre-M23 pages rows validate, normalize, save ordinary edits, and allow publishing without hero video", async () => {
  const { auth, repo } = makeMemoryRepo({ legacyPages: true });

  // 1. Listing pre-M23 9-field pages rows succeeds and normalizes missing M23 columns
  const pages = await repo.list("pages", "published");
  assert.equal(pages.length, 1);
  assert.equal(pages[0].hero_video_media_id, null);
  assert.equal(pages[0].hero_video_enabled, false);
  assert.equal(isContentRow("pages", pages[0], "published"), true);
  assert.equal(normalizeContentRow("pages", pages[0]).hero_video_enabled, false);

  // 2. Refresh drafts endpoint returns structured published_only status (no unavailable error)
  const statusRes = await readWebsiteDraftStatus("home", { auth });
  assert.equal(statusRes.status, 200);
  const statusJson = await statusRes.json();
  assert.equal(statusJson.ok, true);
  assert.equal(statusJson.status, "published_only");

  // 3. Saving an ordinary page draft (static hero image, hero_video_enabled=false) succeeds on pre-M23 DB
  const saved = await repo.save("pages", {
    position: 0,
    visible: true,
    page_key: "home",
    title: "Royal Castellane Updated",
    hero_media_id: ID.heroImg,
    hero_video_media_id: null,
    hero_video_enabled: false,
    seo_title: null,
    seo_description: null,
    canonical_url: null,
    social_media_id: null,
  });
  assert.equal(saved.title, "Royal Castellane Updated");
  assert.equal(saved.hero_video_enabled, false);

  // 4. Publishing service lists drafts and assembles a valid snapshot without hero video
  const draftSummary = await listPublishableDrafts(repo);
  assert.equal(draftSummary.drafts.length, 3); // saved home page draft + imgE draft + heroVid draft
  const candidate = await assembleCandidateSnapshot(repo, {
    selectedDrafts: [{ resource: "pages", id: saved.id }],
  });
  assert.equal(candidate.payload.resources.pages.length, 1);
  assert.equal(candidate.payload.resources.pages[0].title, "Royal Castellane Updated");
  // Critical: unchanged published gallery section & 4 items MUST be preserved when page draft is promoted!
  assert.equal(candidate.payload.resources.sections.length, 1);
  assert.equal(candidate.payload.resources.section_items.length, 4);
});

test("Travel Gallery appends without overwriting published images, supports edit/reorder/remove/restore, and publishes in exact order", async () => {
  const { auth, repo, store } = makeMemoryRepo({ legacyPages: false });

  // 1. Existing 4 published images load cleanly
  const initial = await readGalleryWorkspace(repo);
  assert.equal(initial.items.length, 4);
  assert.deepEqual(initial.items.map((i) => i.label), ["Image A", "Image B", "Image C", "Image D"]);
  assert.equal(initial.counts.published, 4);

  // 2. Append Image E as a draft -> existing A, B, C, D remain intact
  const added = await addGalleryImageDraft(repo, { mediaId: ID.imgE, label: "Image E", caption: "Sunset cruise" });
  const afterAdd = await readGalleryWorkspace(repo);
  assert.equal(afterAdd.items.length, 5);
  assert.deepEqual(afterAdd.items.map((i) => i.label), ["Image A", "Image B", "Image C", "Image D", "Image E"]);
  assert.equal(afterAdd.items[4].status, "draft_new");
  assert.equal(afterAdd.items[4].caption, "Sunset cruise");

  // 3. Edit existing published Image B -> updates draft counterpart in place without duplicating
  await updateGalleryImageDraft(repo, { itemKey: "gallery-b", mediaId: ID.imgB, label: "Image B Refined", caption: "Backwaters" });
  const afterEdit = await readGalleryWorkspace(repo);
  assert.equal(afterEdit.items.length, 5);
  assert.equal(afterEdit.items[1].label, "Image B Refined");
  assert.equal(afterEdit.items[1].status, "draft_modified");

  // 4. Reorder: move Image E to position #1
  await reorderGalleryDraft(repo, [added.itemKey, "gallery-a", "gallery-b", "gallery-c", "gallery-d"]);
  const afterReorder = await readGalleryWorkspace(repo);
  assert.deepEqual(afterReorder.items.map((i) => i.label), ["Image E", "Image A", "Image B Refined", "Image C", "Image D"]);

  // 5. Remove published Image D -> marked pending removal in draft only; published row & media preserved
  const removeRes = await removeGalleryImageDraft(repo, { itemKey: "gallery-d" }, { canDelete: true });
  assert.equal(removeRes.removed, "marked_hidden");
  assert.ok(store.media.some((m) => m.id === ID.imgD), "Cloudinary media record must not be deleted");
  assert.ok(store.section_items.some((i) => i.id === ID.itemD && i.state === "published" && i.visible === true), "Published item must remain live until published");

  const afterRemove = await readGalleryWorkspace(repo);
  assert.equal(afterRemove.counts.draftRemoved, 1);

  // 6. Publish candidate snapshot -> Image D excluded, remaining 4 rendered in exact order [E, A, B Refined, C]
  const candidate = await assembleCandidateSnapshot(repo, { includeAllDrafts: true });
  const homeView = await getPublicHomeView(candidate.payload);
  assert.deepEqual(
    homeView.home.gallery.items.map((i) => i.alt),
    ["Image E", "Image A", "Image B Refined", "Image C"],
  );

  // 7. Restore Image D in draft -> becomes visible again
  await restoreGalleryImageDraft(repo, { itemKey: "gallery-d" });
  const afterRestore = await readGalleryWorkspace(repo);
  assert.equal(afterRestore.counts.draftRemoved, 0);

  // 8. HTTP route enforces authorization & same-origin
  const viewer = makeMemoryRepo({ role: "viewer" });
  const deniedGet = await getGalleryHttp({ auth: viewer.auth });
  assert.equal(deniedGet.status, 403);
  const crossOrigin = await postGalleryHttp(
    new Request("https://cms.example/api/admin/gallery", {
      method: "POST",
      headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add" }),
    }),
    { origin: "https://cms.example", auth },
  );
  assert.equal(crossOrigin.status, 403);
});

test("Hero Media video mode auto-selects draft video media dependency and resolves adaptive Cloudinary sources on homepage", async () => {
  const { repo } = makeMemoryRepo({ legacyPages: false });

  const pageDraft = await repo.save("pages", {
    position: 0,
    visible: true,
    page_key: "home",
    title: "Royal Castellane Holidays",
    hero_media_id: ID.heroImg,
    hero_video_media_id: ID.heroVid,
    hero_video_enabled: true,
    seo_title: null,
    seo_description: null,
    canonical_url: null,
    social_media_id: null,
  });

  // Selecting ONLY the page draft must automatically pull in the draft hero video media asset!
  const candidate = await assembleCandidateSnapshot(repo, {
    selectedDrafts: [{ resource: "pages", id: pageDraft.id }],
  });
  assert.ok(candidate.promotedDrafts.some((d) => d.resource === "media" && d.id === ID.heroVid));

  const homeView = await getPublicHomeView(candidate.payload);
  assert.equal(homeView.hero.videoEnabled, true);
  assert.equal(homeView.hero.poster, "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/hero.webp");
  assert.equal(homeView.hero.videoSources.length, 2);
  assert.equal(homeView.hero.videoSources[0].type, "video/webm");
  assert.equal(homeView.hero.videoSources[1].type, "video/mp4");
  // Hero-only publish must preserve all unrelated homepage sections
  assert.equal(homeView.home.sections.destinations, true);
  assert.equal(homeView.home.sections.about, true);
  assert.equal(homeView.home.sections.gallery, true);
  assert.equal(homeView.home.sections.leadership, true);

  // Switching back from Video -> Image preserves both asset references while disabling video playback
  const switchedBack = await repo.save(
    "pages",
    {
      position: 0,
      visible: true,
      page_key: "home",
      title: "Royal Castellane Holidays",
      hero_media_id: ID.heroImg,
      hero_video_media_id: ID.heroVid,
      hero_video_enabled: false,
      seo_title: null,
      seo_description: null,
      canonical_url: null,
      social_media_id: null,
    },
    { id: pageDraft.id, revision: pageDraft.revision },
  );
  const imageCandidate = await assembleCandidateSnapshot(repo, {
    selectedDrafts: [{ resource: "pages", id: switchedBack.id }],
  });
  const imageHomeView = await getPublicHomeView(imageCandidate.payload);
  assert.equal(imageHomeView.hero.videoEnabled, false);
  assert.equal(imageHomeView.hero.videoSources.length, 0);
  assert.equal(imageHomeView.hero.poster, "https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/hero.webp");
  assert.equal(switchedBack.hero_video_media_id, ID.heroVid, "Switching to Image mode must retain saved video reference");
});

test("Travel Gallery adopts the exact 5 live homepage baseline photographs when no CMS gallery rows exist yet", async () => {
  const { repo, store } = makeMemoryRepo({ legacyPages: false });
  // Simulate a DB with zero published gallery section_items (homepage showing built-in fallback photos)
  store.sections = [];
  store.section_items = [];

  // 1. Initial read reflects the exact 5 live homepage fallback photographs as Published live
  const initial = await readGalleryWorkspace(repo);
  assert.equal(initial.items.length, 5);
  assert.equal(initial.counts.published, 5);
  assert.equal(initial.counts.draftNew, 0);
  assert.equal(initial.counts.draftModified, 0);
  assert.equal(initial.counts.draftRemoved, 0);
  assert.deepEqual(
    initial.items.map((i) => i.previewUrl),
    [
      "/assets/images/royal-castellane/gallery-indian-mountains.webp",
      "/assets/images/royal-castellane/gallery-thailand.webp",
      "/assets/images/royal-castellane/gallery-kayak.webp",
      "/assets/images/royal-castellane/gallery-alpine-hikers.webp",
      "/assets/images/royal-castellane/gallery-coast.webp",
    ],
  );
  assert.equal(initial.items[0].label, "Mountain road in India");

  // 2. Appending a 6th photo adopts all 5 baseline photos intact and appends the new one as New draft
  await addGalleryImageDraft(repo, { mediaId: ID.imgE, label: "New Kerala Sunset", caption: "Evening cruise" });
  const afterAdd = await readGalleryWorkspace(repo);
  assert.equal(afterAdd.items.length, 6);
  assert.equal(afterAdd.counts.published, 5);
  assert.equal(afterAdd.counts.draftNew, 1);
  assert.equal(afterAdd.items[5].label, "New Kerala Sunset");
  assert.equal(afterAdd.items[5].status, "draft_new");

  // 3. Editing baseline #2 title without changing its image preserves the baseline image and marks Modified draft
  await updateGalleryImageDraft(repo, {
    itemKey: "baseline-gallery-thailand",
    mediaId: "",
    label: "Longtail boat in Krabi",
    caption: "Thailand islands",
  });
  const afterEdit = await readGalleryWorkspace(repo);
  assert.equal(afterEdit.counts.published, 4);
  assert.equal(afterEdit.counts.draftModified, 1);
  assert.equal(afterEdit.items[1].label, "Longtail boat in Krabi");
  assert.equal(afterEdit.items[1].previewUrl, "/assets/images/royal-castellane/gallery-thailand.webp");

  // 4. Removing baseline #5 marks it pending removal (draft_removed) without deleting media
  await removeGalleryImageDraft(repo, { itemKey: "baseline-gallery-coast" }, { canDelete: true });
  const afterRemove = await readGalleryWorkspace(repo);
  assert.equal(afterRemove.counts.draftRemoved, 1);

  // 5. Candidate snapshot publishes the 4 kept baseline photos + appended #6 in exact order
  //    AND preserves ALL unrelated homepage sections (destinations, booking, about, leadership, rating, promo)
  const candidate = await assembleCandidateSnapshot(repo, { includeAllDrafts: true });
  const homeView = await getPublicHomeView(candidate.payload);
  assert.equal(homeView.home.sections.destinations, true, "Gallery-only publish must preserve Destinations section");
  assert.equal(homeView.home.sections.booking, true, "Gallery-only publish must preserve Booking section");
  assert.equal(homeView.home.sections.about, true, "Gallery-only publish must preserve About section");
  assert.equal(homeView.home.sections.gallery, true, "Gallery-only publish must preserve Gallery section");
  assert.equal(homeView.home.sections.leadership, true, "Gallery-only publish must preserve Leadership section");
  assert.equal(homeView.home.sections.rating, true, "Gallery-only publish must preserve Rating section");
  assert.equal(homeView.home.sections.promo, true, "Gallery-only publish must preserve Promo section");
  assert.deepEqual(
    homeView.home.gallery.items.map((i) => i.alt),
    [
      "Mountain road in India",
      "Longtail boat in Krabi",
      "Kayaker on a forest lake",
      "Hikers in an alpine valley",
      "New Kerala Sunset",
    ],
  );
});

test("publishing awareness summarizes additions, updates, removals, excludes unassigned media, and avoids block double-counting", async () => {
  const { computePendingSummary, formatPendingBreakdown } = await import("../../lib/cms/publish-awareness.ts");
  const { buildWorkspaceNavigation } = await import("../../lib/cms/navigation.ts");

  const summary = computePendingSummary([
    { resource: "media", id: "m1", naturalKey: "unused-upload", hasPublishedCounterpart: false, changeType: "addition" },
    { resource: "destinations", id: "d1", naturalKey: "kerala", hasPublishedCounterpart: true, changeType: "update" },
    { resource: "section_items", id: "g1", naturalKey: "home:gallery:gallery-new", hasPublishedCounterpart: false, changeType: "addition" },
    { resource: "destinations", id: "d2", naturalKey: "old-dest", hasPublishedCounterpart: true, changeType: "removal" },
    { resource: "articles", id: "a1", naturalKey: "kerala-story", hasPublishedCounterpart: false, changeType: "addition" },
    { resource: "article_blocks", id: "b1", naturalKey: "a1:b1", hasPublishedCounterpart: false, changeType: "addition" },
  ]);

  assert.equal(summary.total, 4);
  assert.equal(summary.additions, 2);
  assert.equal(summary.updates, 1);
  assert.equal(summary.removals, 1);
  assert.deepEqual(summary.affectedSections, ["Destinations", "Travel Gallery", "Blog"]);
  assert.equal(formatPendingBreakdown(summary), "2 additions, 1 update, 1 removal");

  const nav = buildWorkspaceNavigation({ canReadEnquiries: true, canWriteContent: true, canManageAdministrators: true });
  const publishItem = nav.flatMap((s) => s.items).find((item) => item.href === "/admin/publish");
  assert.equal(publishItem?.badgeKey, "publish");
});
