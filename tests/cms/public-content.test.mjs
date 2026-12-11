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

const {
  getPublicAboutView,
  getPublicBlogIndexView,
  getPublicBlogPostView,
  getPublicBlogSlugs,
  getPublicContactView,
  getPublicHomeView,
  getPublicSiteLayoutView,
} = await import("../../lib/cms/public-content.ts");
const { FALLBACK_IMAGE_SRC, resolveImageSrc } = await import("../../content/media.ts");

const makeId = (n) => "9d100000-0000-4000-8000-" + String(n).padStart(12, "0");
const ts = "2026-12-07T11:00:00Z";

function makeSnapshot() {
  const mediaId = makeId(1);
  const catId = makeId(2);
  const articleId = makeId(3);
  const aboutPageId = makeId(4);
  const contactPageId = makeId(5);
  const blogPageId = makeId(6);
  const homePageId = makeId(7);

  return {
    schemaVersion: 1,
    generatedAt: ts,
    resources: {
      media: [
        {
          id: mediaId,
          position: 0,
          asset_key: "kerala-cover",
          url: "/assets/images/royal-castellane/blog-lagoon.webp",
          alt: "Kerala lagoon",
          width: 1200,
          height: 800,
          focal_x: 50,
          focal_y: 45,
          responsive_url: null,
          responsive_width: null,
        },
      ],
      settings: [
        {
          id: makeId(10),
          position: 0,
          singleton: true,
          name: "Royal Castellane Holidays",
          short_name: "Royal Castellane",
          tagline: "Crafted journeys from Kerala",
          location: "Kozhikode, Kerala",
          category: "Travel Agency",
          address: "CD Tower, Kozhikode",
          email: "hello@royalcastellane.test",
          whatsapp_number: "919876543210",
          whatsapp_greeting: "Hello",
          google_rating: 4.9,
          google_review_count: 42,
          google_reviews_url: "https://example.test/reviews",
          seo_title: null,
          seo_description: null,
          canonical_url: null,
          social_media_id: null,
        },
      ],
      phones: [
        {
          id: makeId(11),
          position: 0,
          phone_key: "primary",
          label: "Call desk",
          number: "+919876543210",
          display: "+91 98765 43210",
          is_primary: true,
        },
      ],
      navigation: [],
      pages: [
        { id: homePageId, position: 0, page_key: "home", title: "Home", hero_media_id: null, seo_title: null, seo_description: null, canonical_url: null, social_media_id: null },
        { id: aboutPageId, position: 1, page_key: "about", title: "About Royal Castellane", hero_media_id: mediaId, seo_title: "About Snapshot", seo_description: "About snapshot SEO", canonical_url: null, social_media_id: null },
        { id: contactPageId, position: 2, page_key: "contact", title: "Contact Snapshot", hero_media_id: null, seo_title: "Contact Snapshot", seo_description: "Contact snapshot SEO", canonical_url: null, social_media_id: null },
        { id: blogPageId, position: 3, page_key: "blog", title: "Journal Snapshot", hero_media_id: null, seo_title: "Journal Snapshot", seo_description: "Journal snapshot SEO", canonical_url: null, social_media_id: null },
      ],
      sections: [
        { id: makeId(20), position: 0, page_id: aboutPageId, section_key: "intro", eyebrow: "Snapshot Eyebrow", heading: "Snapshot Heading", subheading: null, body: "Paragraph one.\n\nParagraph two.", cta_label: null, cta_href: null, secondary_label: null, secondary_href: null },
        { id: makeId(21), position: 0, page_id: homePageId, section_key: "destinations", eyebrow: "Explore", heading: "Snapshot Destinations", subheading: null, body: null, cta_label: null, cta_href: null, secondary_label: null, secondary_href: null },
      ],
      section_items: [],
      destinations: [
        { id: makeId(30), position: 0, slug: "munnar", name: "Munnar", description: "Misty hills", region: "Kerala", featured: true, media_id: mediaId, image_alt: "Tea hills", href: "/contact", seo_title: null, seo_description: null, canonical_url: null, social_media_id: null },
      ],
      leaders: [
        { id: makeId(31), position: 0, slug: "sudheesh-kumar-valappil", name: "SUDHEESH KUMAR V", designation: "Managing Director", image_id: mediaId, image_alt: "Director portrait", short_description: "Co-founder", biography: null },
      ],
      categories: [{ id: catId, position: 0, slug: "kerala", label: "Kerala" }],
      articles: [
        {
          id: articleId,
          position: 0,
          slug: "snapshot-kerala-story",
          title: "Snapshot Kerala Story",
          excerpt: "Snapshot excerpt",
          category_id: catId,
          featured_media_id: mediaId,
          author_name: "Editorial",
          author_role: "Writer",
          reading_time: 4,
          featured: true,
          published_on: "2026-12-05",
          updated_on: null,
          seo_title: "Snapshot Story SEO",
          seo_description: "Snapshot Story Desc",
          canonical_url: null,
          social_media_id: null,
        },
      ],
      article_blocks: [
        { id: makeId(40), position: 0, article_id: articleId, kind: "paragraph", heading_level: null, body: "First paragraph from snapshot.", media_id: null, caption: null, image_alt: null, image_width: null, image_height: null, list_style: null, items: null },
        { id: makeId(41), position: 1, article_id: articleId, kind: "list", heading_level: null, body: null, media_id: null, caption: null, image_alt: null, image_width: null, image_height: null, list_style: "bullet", items: ["Point one", "Point two"] },
      ],
    },
  };
}

test("falls back cleanly to static content modules when no active snapshot exists", async () => {
  const home = await getPublicHomeView(null);
  assert.ok(home.home.destinations.items.length >= 4);
  assert.ok(home.leadership.members.length >= 2);
  assert.equal(home.blogPosts.length, 0);

  const about = await getPublicAboutView(null);
  assert.equal(about.hero.title, "About Us");

  const contact = await getPublicContactView(null);
  assert.equal(contact.hero.title, "Contact Us");

  const blogIndex = await getPublicBlogIndexView(null);
  assert.ok(blogIndex.posts.some((p) => p.slug === "life-on-the-kerala-backwaters"));

  const post = await getPublicBlogPostView("life-on-the-kerala-backwaters", null);
  assert.ok(post);
  assert.equal(await getPublicBlogPostView("non-existent-slug", null), null);
  assert.ok((await getPublicBlogSlugs(null)).length >= 6);
});

test("maps published snapshot data across all five public route views and isolates missing slugs", async () => {
  const snapshot = makeSnapshot();

  const home = await getPublicHomeView(snapshot);
  assert.equal(home.home.destinations.items[0].name, "Munnar");
  assert.equal(home.home.destinations.items[0].description, "Misty hills");
  assert.equal(home.home.rating.reviewCount, 42);
  assert.equal(home.leadership.members[0].designation, "Managing Director");
  assert.equal(home.blogPosts[0].title, "Snapshot Kerala Story");

  const about = await getPublicAboutView(snapshot);
  assert.equal(about.about.seo.title, "About Snapshot");
  assert.equal(about.hero.title, "About Royal Castellane");
  assert.deepEqual(about.about.intro.paragraphs, ["Paragraph one.", "Paragraph two."]);

  const contact = await getPublicContactView(snapshot);
  assert.equal(contact.contact.seo.title, "Contact Snapshot");
  assert.equal(contact.contact.details.find((d) => d.kind === "phone")?.value, "+91 98765 43210");
  assert.equal(contact.contact.details.find((d) => d.kind === "email")?.value, "hello@royalcastellane.test");

  const blogIndex = await getPublicBlogIndexView(snapshot);
  assert.equal(blogIndex.seoTitle, "Journal Snapshot");
  assert.equal(blogIndex.posts.length, 1);
  assert.equal(blogIndex.posts[0].slug, "snapshot-kerala-story");

  const postView = await getPublicBlogPostView("snapshot-kerala-story", snapshot);
  assert.ok(postView);
  assert.equal(postView.post.seoTitle, "Snapshot Story SEO");
  assert.equal(postView.post.content.length, 2);

  // When a live snapshot has published articles, absent/unpublished slugs return null (404)
  assert.equal(await getPublicBlogPostView("life-on-the-kerala-backwaters", snapshot), null);
  assert.deepEqual(await getPublicBlogSlugs(snapshot), [{ slug: "snapshot-kerala-story" }]);

  const seoSnapshot = {
    ...snapshot,
    resources: {
      ...snapshot.resources,
      settings: [
        {
          ...snapshot.resources.settings[0],
          seo_title: "Royal Castellane Snapshot",
          seo_description: "Snapshot tagline",
          social_media_id: makeId(1),
        },
      ],
    },
  };
  const layout = await getPublicSiteLayoutView(seoSnapshot);
  assert.equal(layout.seoTitle, "Royal Castellane Snapshot");
  assert.equal(layout.seoDescription, "Snapshot tagline");
  assert.equal(layout.socialImage?.src, "/assets/images/royal-castellane/blog-lagoon.webp");

  assert.equal(postView.categories.some((c) => c.slug === "kerala" && c.label === "Kerala"), true);
  assert.equal(resolveImageSrc(""), FALLBACK_IMAGE_SRC);
  assert.equal(resolveImageSrc(null), FALLBACK_IMAGE_SRC);
  assert.equal(resolveImageSrc("/assets/images/test.webp"), "/assets/images/test.webp");
});
