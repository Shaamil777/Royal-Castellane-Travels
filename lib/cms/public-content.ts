import "server-only";

import { cache } from "react";
import { aboutContent, type AboutContent } from "@/content/about";
import {
  agency,
  homepageBlogPosts,
  homepageFlags,
  homepageHeroIntro,
  homepageHeroVideo,
  homepageMedia,
  homepageTeam,
  homepageTestimonials,
  sampleHomePackages,
  type BlogPost as HomeBlogPost,
} from "@/content/agency";
import {
  blogCategories,
  getPostBySlug,
  getPublishedPosts,
  type BlogCategory,
  type BlogPost,
  type ContentBlock,
} from "@/content/blog";
import { contactContent, isEmbeddableMapUrl, type ContactDetail } from "@/content/contact";
import { homeContent, type DestinationItem } from "@/content/home";
import { leadershipContent, type LeadershipMember } from "@/content/leadership";
import { FALLBACK_IMAGE_SRC, type MediaImage } from "@/content/media";
import { defaultHeroImage, innerPages, type InnerHeroContent } from "@/content/pages";
import { footerNav, headerCta, mainNav, type NavItem } from "@/content/site";
import { assembleCandidateSnapshot, type PublicSnapshotRecord, type SnapshotPayload } from "./publish";
import { getActiveSnapshot } from "./snapshot-reader";
import { buildWhatsAppUrl } from "./whatsapp";

const requestActiveSnapshot = cache(() => getActiveSnapshot());

/**
 * Returns the active published snapshot for normal requests, or an uncached
 * authenticated draft preview snapshot when Next.js Draft Mode is enabled
 * AND the caller holds an active Super Admin or Editor session.
 */
export const getRequestPublicSnapshot = cache(
  async (): Promise<{ snapshot: SnapshotPayload | null; isPreview: boolean }> => {
    let previewEnabled = false;
    try {
      const { draftMode } = await import("next/headers");
      previewEnabled = (await draftMode()).isEnabled;
    } catch {
      previewEnabled = false;
    }
    if (previewEnabled) {
      try {
        const [{ publishRouteDependencies }, { checkCmsAccess }] = await Promise.all([
          import("./server"),
          import("./access"),
        ]);
        const { auth } = await publishRouteDependencies();
        const access = await checkCmsAccess(auth, "content:write");
        if (access.status === 200 && auth?.content) {
          const candidate = await assembleCandidateSnapshot(auth.content, { includeAllDrafts: true });
          return { snapshot: candidate.payload, isPreview: true };
        }
      } catch {
        // Fall through to published snapshot on any auth/assembly failure.
      }
    }
    return { snapshot: await requestActiveSnapshot(), isPreview: false };
  },
);

function mediaById(snapshot: SnapshotPayload): Map<string, PublicSnapshotRecord<"media">> {
  return new Map(snapshot.resources.media.map((m) => [m.id, m]));
}

function toMediaImage(
  record: PublicSnapshotRecord<"media"> | undefined,
  altOverride?: string | null,
): MediaImage | undefined {
  if (!record || typeof record.url !== "string") return undefined;
  const width = typeof record.width === "number" ? record.width : 800;
  const height = typeof record.height === "number" ? record.height : 600;
  const alt = typeof altOverride === "string" && altOverride.trim() ? altOverride : String(record.alt ?? "");
  return {
    src: record.url,
    width,
    height,
    alt,
    ...(typeof record.responsive_url === "string" && typeof record.responsive_width === "number"
      ? { src2x: record.responsive_url, width2x: record.responsive_width }
      : {}),
    ...(typeof record.focal_x === "number" && typeof record.focal_y === "number"
      ? { focal: { x: record.focal_x, y: record.focal_y } }
      : {}),
  };
}

function mapSnapshotBlogPosts(
  snapshot: SnapshotPayload,
  mediaMap: Map<string, PublicSnapshotRecord<"media">>,
): BlogPost[] {
  const categories = new Map(snapshot.resources.categories.map((c) => [c.id, c]));
  const blocksByArticle = new Map<string, PublicSnapshotRecord<"article_blocks">[]>();
  for (const block of snapshot.resources.article_blocks) {
    if (typeof block.article_id !== "string") continue;
    const list = blocksByArticle.get(block.article_id) ?? [];
    list.push(block);
    blocksByArticle.set(block.article_id, list);
  }

  const mapped: BlogPost[] = [];
  for (const article of snapshot.resources.articles) {
    if (typeof article.slug !== "string" || typeof article.title !== "string" || typeof article.excerpt !== "string") {
      continue;
    }
    const category = typeof article.category_id === "string" ? categories.get(article.category_id) : undefined;
    const categorySlug =
      category && typeof category.slug === "string" && category.slug.trim()
        ? (category.slug as BlogCategory)
        : "destinations";

    const coverRecord = typeof article.featured_media_id === "string" ? mediaMap.get(article.featured_media_id) : undefined;
    const coverImage = toMediaImage(coverRecord);
    const featuredImage = {
      src: coverImage?.src ?? "/assets/images/royal-castellane/blog-lagoon.webp",
      alt: coverImage?.alt ?? article.title,
      width: coverImage?.width ?? 1200,
      height: coverImage?.height ?? 800,
      ...(coverImage?.focal ? { focal: coverImage.focal } : {}),
    };

    const rawBlocks = [...(blocksByArticle.get(article.id) ?? [])].sort(
      (a, b) => a.position - b.position || a.id.localeCompare(b.id),
    );
    const content: ContentBlock[] = [];
    for (const block of rawBlocks) {
      if (block.kind === "paragraph" && typeof block.body === "string") {
        content.push({ type: "paragraph", text: block.body });
      } else if (
        block.kind === "heading" &&
        typeof block.body === "string" &&
        (block.heading_level === 2 || block.heading_level === 3 || block.heading_level === 4)
      ) {
        content.push({ type: "heading", level: block.heading_level, text: block.body });
      } else if (block.kind === "image" && typeof block.media_id === "string") {
        const img = toMediaImage(mediaMap.get(block.media_id), typeof block.image_alt === "string" ? block.image_alt : null);
        if (img) {
          content.push({
            type: "image",
            src: img.src,
            alt: img.alt,
            width: typeof block.image_width === "number" ? block.image_width : img.width,
            height: typeof block.image_height === "number" ? block.image_height : img.height,
            ...(typeof block.caption === "string" ? { caption: block.caption } : {}),
          });
        }
      } else if (
        block.kind === "list" &&
        (block.list_style === "bullet" || block.list_style === "numbered") &&
        Array.isArray(block.items)
      ) {
        content.push({
          type: "list",
          style: block.list_style,
          items: block.items.filter((item): item is string => typeof item === "string"),
        });
      }
    }

    mapped.push({
      slug: article.slug,
      title: article.title,
      excerpt: article.excerpt,
      featuredImage,
      category: categorySlug,
      publishedAt: typeof article.published_on === "string" ? article.published_on : "2025-01-01",
      ...(typeof article.updated_on === "string" ? { updatedAt: article.updated_on } : {}),
      ...(typeof article.author_name === "string"
        ? {
            author: {
              name: article.author_name,
              ...(typeof article.author_role === "string" ? { role: article.author_role } : {}),
            },
          }
        : {}),
      ...(typeof article.reading_time === "number" ? { readingTime: article.reading_time } : {}),
      content,
      ...(typeof article.seo_title === "string" ? { seoTitle: article.seo_title } : {}),
      ...(typeof article.seo_description === "string" ? { seoDescription: article.seo_description } : {}),
      status: "published",
      featured: Boolean(article.featured),
    });
  }

  return mapped.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
}

function mapSnapshotLeaders(
  snapshot: SnapshotPayload,
  mediaMap: Map<string, PublicSnapshotRecord<"media">>,
): LeadershipMember[] | null {
  if (snapshot.resources.leaders.length === 0) return null;
  const fallbackBySlug = new Map(leadershipContent.members.map((m) => [m.id, m]));
  const mapped: LeadershipMember[] = [];
  for (const leader of snapshot.resources.leaders) {
    if (typeof leader.slug !== "string" || typeof leader.name !== "string" || typeof leader.designation !== "string") {
      continue;
    }
    const fallback = fallbackBySlug.get(leader.slug);
    const resolvedImage =
      toMediaImage(
        typeof leader.image_id === "string" ? mediaMap.get(leader.image_id) : undefined,
        typeof leader.image_alt === "string" ? leader.image_alt : null,
      ) ?? fallback?.image;
    if (!resolvedImage) continue;

    mapped.push({
      id: leader.slug,
      name: leader.name,
      designation: leader.designation,
      image: resolvedImage,
      ...(typeof leader.short_description === "string" ? { shortDescription: leader.short_description } : {}),
      ...(typeof leader.biography === "string" ? { biography: leader.biography } : {}),
      displayOrder: leader.position,
    });
  }
  return mapped.length > 0 ? mapped.sort((a, b) => a.displayOrder - b.displayOrder) : null;
}

function mapSnapshotDestinations(
  snapshot: SnapshotPayload,
  mediaMap: Map<string, PublicSnapshotRecord<"media">>,
): DestinationItem[] | null {
  if (snapshot.resources.destinations.length === 0) return null;
  const fallbackBySlug = new Map(
    homeContent.destinations.items.map((item) => [item.name.toLowerCase(), item]),
  );
  const mapped: DestinationItem[] = [];
  for (const dest of snapshot.resources.destinations) {
    if (typeof dest.name !== "string" || typeof dest.href !== "string") continue;
    const fallback = fallbackBySlug.get(dest.name.toLowerCase());
    const image =
      toMediaImage(
        typeof dest.media_id === "string" ? mediaMap.get(dest.media_id) : undefined,
        typeof dest.image_alt === "string" ? dest.image_alt : null,
      ) ?? fallback?.image;
    if (!image) continue;
    mapped.push({
      name: dest.name,
      ...(typeof dest.description === "string" ? { description: dest.description } : {}),
      image,
      href: dest.href,
    });
  }
  return mapped.length > 0 ? mapped : null;
}

function baselineGalleryImageByKey(itemKey: unknown): MediaImage | undefined {
  if (typeof itemKey !== "string" || !itemKey.startsWith("baseline-")) return undefined;
  const stem = itemKey.slice("baseline-".length);
  return homeContent.gallery.items.find((photo) => {
    const fileStem = photo.src.split("/").pop()?.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    return fileStem === stem;
  });
}

function resolveGalleryItemImage(
  item: PublicSnapshotRecord<"section_items">,
  mediaMap: Map<string, PublicSnapshotRecord<"media">>,
): MediaImage | undefined {
  const altOverride = typeof item.label === "string" && item.label.trim() ? item.label.trim() : null;
  if (typeof item.media_id === "string") {
    return toMediaImage(mediaMap.get(item.media_id), altOverride);
  }
  const baseline = baselineGalleryImageByKey(item.item_key);
  if (!baseline) return undefined;
  return altOverride ? { ...baseline, alt: altOverride } : baseline;
}

function pageSectionsFor(snapshot: SnapshotPayload, pageKey: string) {
  const page = snapshot.resources.pages.find((p) => p.page_key === pageKey);
  if (!page) {
    return {
      page: undefined,
      sections: new Map<string, PublicSnapshotRecord<"sections">>(),
      itemsBySection: new Map<string, PublicSnapshotRecord<"section_items">[]>(),
    };
  }
  const sections = new Map(
    snapshot.resources.sections
      .filter((s) => s.page_id === page.id && typeof s.section_key === "string")
      .map((s) => [String(s.section_key), s]),
  );
  const itemsBySection = new Map<string, PublicSnapshotRecord<"section_items">[]>();
  for (const item of snapshot.resources.section_items) {
    if (typeof item.section_id !== "string") continue;
    const list = itemsBySection.get(item.section_id) ?? [];
    list.push(item);
    itemsBySection.set(item.section_id, list);
  }
  return { page, sections, itemsBySection };
}

function resolveHero(
  fallback: InnerHeroContent,
  page: PublicSnapshotRecord<"pages"> | undefined,
  mediaMap: Map<string, PublicSnapshotRecord<"media">>,
): InnerHeroContent {
  if (!page) return fallback;
  const heroImg = typeof page.hero_media_id === "string" ? toMediaImage(mediaMap.get(page.hero_media_id)) : undefined;
  return {
    ...fallback,
    title: typeof page.title === "string" && page.title.trim() ? page.title : fallback.title,
    ...(heroImg ? { image: heroImg } : {}),
  };
}

function resolveSettingsRating(snapshot: SnapshotPayload) {
  const settings = snapshot.resources.settings[0];
  if (!settings) return null;
  const rating = typeof settings.google_rating === "number" ? settings.google_rating : agency.googleBusinessProfile.rating;
  const count =
    typeof settings.google_review_count === "number"
      ? settings.google_review_count
      : agency.googleBusinessProfile.reviewCount;
  const url =
    typeof settings.google_reviews_url === "string" ? settings.google_reviews_url : agency.googleBusinessProfile.url;
  return {
    name: typeof settings.name === "string" ? settings.name : agency.name,
    address: typeof settings.address === "string" ? settings.address : agency.address,
    location: typeof settings.location === "string" ? settings.location : agency.location,
    tagline: typeof settings.tagline === "string" ? settings.tagline : agency.tagline,
    email: typeof settings.email === "string" ? settings.email : undefined,
    rating,
    count,
    url,
  };
}

export type SiteLayoutView = {
  isPreview: boolean;
  agencyName: string;
  shortName: string;
  tagline: string;
  location: string;
  category: string;
  address: string;
  email: string;
  whatsappUrl: string;
  phones: ReadonlyArray<{ label: string; display: string; tel: string; primary?: boolean }>;
  mainNav: readonly NavItem[];
  footerNav: readonly NavItem[];
  headerCta: { label: string; href: string };
  socialLinks: ReadonlyArray<{ label: string; href: string; iconClass: string }>;
  footerQuickLinksHeading: string;
  footerContactHeading: string;
  footerGalleryHeading: string;
  footerGalleryImages: readonly MediaImage[];
  copyright: string;
  seoTitle: string;
  seoDescription: string;
  socialImage?: MediaImage;
};

export async function getPublicSiteLayoutView(snapshotOverride?: SnapshotPayload | null): Promise<SiteLayoutView> {
  const resolved =
    snapshotOverride !== undefined
      ? { snapshot: snapshotOverride, isPreview: false }
      : await getRequestPublicSnapshot();
  const snapshot = resolved.snapshot;

  const fallbackPhones = agency.phones.map((p, index) => ({
    label: index === 0 ? "Primary" : "Phone",
    display: p.display,
    tel: p.href,
    primary: index === 0,
  }));
  const fallbackWaNumber =
    agency.phones[0]?.href.replace(/^tel:\+?/, "") ?? "917994186444";
  const fallbackWaGreeting = `Hi ${agency.name}, I'm interested in planning a trip.`;
  const fallbackWaUrl = buildWhatsAppUrl(fallbackWaNumber, fallbackWaGreeting) ?? "https://wa.me/917994186444";

  const defaultDescription = `${agency.tagline}. ${agency.category} in ${agency.location}.`;

  if (!snapshot) {
    return {
      isPreview: resolved.isPreview,
      agencyName: agency.name,
      shortName: agency.shortName,
      tagline: agency.tagline,
      location: agency.location,
      category: agency.category,
      address: agency.address,
      email: contactContent.details.find((d) => d.kind === "email")?.value ?? "",
      whatsappUrl: fallbackWaUrl,
      phones: fallbackPhones,
      mainNav,
      footerNav,
      headerCta,
      socialLinks: agency.socialLinks,
      footerQuickLinksHeading: "quick links",
      footerContactHeading: "contact us",
      footerGalleryHeading: "gallery",
      footerGalleryImages: homeContent.gallery.items.slice(0, 6),
      copyright: `© ${new Date().getFullYear()} ${agency.name}. All rights reserved.`,
      seoTitle: agency.name,
      seoDescription: defaultDescription,
      socialImage: undefined as MediaImage | undefined,
    };
  }

  const settings = snapshot.resources.settings[0];
  const mediaMap = mediaById(snapshot);
  const agencyName = settings && typeof settings.name === "string" ? settings.name : agency.name;
  const waGreeting =
    settings && typeof settings.whatsapp_greeting === "string" && settings.whatsapp_greeting.trim()
      ? settings.whatsapp_greeting.trim()
      : `Hi ${agencyName}, I'm interested in planning a trip.`;
  const whatsappUrl =
    (settings && typeof settings.whatsapp_number === "string"
      ? buildWhatsAppUrl(settings.whatsapp_number, waGreeting)
      : null) ??
    buildWhatsAppUrl(fallbackWaNumber, waGreeting) ??
    fallbackWaUrl;

  const phones =
    snapshot.resources.phones.length > 0
      ? snapshot.resources.phones
          .filter((p) => typeof p.number === "string" && typeof p.display === "string")
          .map((p) => ({
            label: typeof p.label === "string" ? p.label : "Phone",
            display: String(p.display),
            tel: `tel:${String(p.number)}`,
            primary: Boolean(p.is_primary),
          }))
      : fallbackPhones;

  const snapMain = snapshot.resources.navigation
    .filter((n) => n.placement === "main" && typeof n.label === "string" && typeof n.href === "string")
    .map((n) => ({ label: String(n.label), href: String(n.href) }));
  const snapFooter = snapshot.resources.navigation
    .filter((n) => n.placement === "footer" && typeof n.label === "string" && typeof n.href === "string")
    .map((n) => ({ label: String(n.footer_label ?? n.label), href: String(n.href) }));
  const snapCta = snapshot.resources.navigation.find(
    (n) => n.placement === "header-cta" && typeof n.label === "string" && typeof n.href === "string",
  );
  const snapSocial = snapshot.resources.navigation
    .filter((n) => n.placement === "social" && typeof n.label === "string" && typeof n.href === "string")
    .map((n) => ({
      label: String(n.label),
      href: String(n.href),
      iconClass: "fa-brands fa-instagram",
    }));

  const { sections: footerSections, itemsBySection: footerItems } = pageSectionsFor(snapshot, "footer");
  const { sections: homeSections, itemsBySection: homeItems } = pageSectionsFor(snapshot, "home");
  const gallerySec = homeSections.get("gallery");
  const snapGalleryImages = gallerySec
    ? [...(homeItems.get(gallerySec.id) ?? [])]
        .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
        .map((item) => resolveGalleryItemImage(item, mediaMap))
        .filter((img): img is MediaImage => Boolean(img))
    : [];

  const quickLinksSec = footerSections.get("quick-links");
  const contactSec = footerSections.get("contact");
  const galleryFooterSec = footerSections.get("gallery");
  const copyrightSec = footerSections.get("copyright");
  const brandSec = footerSections.get("brand");
  const copyrightItems = copyrightSec ? footerItems.get(copyrightSec.id) ?? [] : [];

  return {
    isPreview: resolved.isPreview,
    agencyName,
    shortName: settings && typeof settings.short_name === "string" ? settings.short_name : agency.shortName,
    tagline:
      brandSec && typeof brandSec.body === "string"
        ? brandSec.body
        : settings && typeof settings.tagline === "string"
          ? settings.tagline
          : agency.tagline,
    location: settings && typeof settings.location === "string" ? settings.location : agency.location,
    category: settings && typeof settings.category === "string" ? settings.category : agency.category,
    address: settings && typeof settings.address === "string" ? settings.address : agency.address,
    email:
      settings && typeof settings.email === "string"
        ? settings.email
        : (contactContent.details.find((d) => d.kind === "email")?.value ?? ""),
    whatsappUrl,
    phones,
    mainNav: snapMain.length > 0 ? snapMain : mainNav,
    footerNav: snapFooter.length > 0 ? snapFooter : footerNav,
    headerCta: snapCta ? { label: String(snapCta.label), href: String(snapCta.href) } : headerCta,
    socialLinks: snapSocial.length > 0 ? snapSocial : agency.socialLinks,
    footerQuickLinksHeading:
      quickLinksSec && typeof quickLinksSec.heading === "string" ? quickLinksSec.heading : "quick links",
    footerContactHeading:
      contactSec && typeof contactSec.heading === "string" ? contactSec.heading : "contact us",
    footerGalleryHeading:
      galleryFooterSec && typeof galleryFooterSec.heading === "string" ? galleryFooterSec.heading : "gallery",
    footerGalleryImages:
      snapGalleryImages.length > 0 ? snapGalleryImages.slice(0, 6) : homeContent.gallery.items.slice(0, 6),
    copyright:
      copyrightItems[0] && typeof copyrightItems[0].body === "string"
        ? copyrightItems[0].body
        : copyrightSec && typeof copyrightSec.body === "string"
          ? copyrightSec.body
          : `© ${new Date().getFullYear()} ${agencyName}. All rights reserved.`,
    seoTitle:
      settings && typeof settings.seo_title === "string"
        ? settings.seo_title
        : agencyName,
    seoDescription:
      settings && typeof settings.seo_description === "string"
        ? settings.seo_description
        : defaultDescription,
    socialImage:
      settings && typeof settings.social_media_id === "string"
        ? toMediaImage(mediaMap.get(settings.social_media_id))
        : undefined,
  };
}

function resolveHeroVideoSources(
  record: PublicSnapshotRecord<"media"> | undefined,
): readonly Readonly<{ src: string; type: string }>[] {
  if (!record || typeof record.url !== "string") return [];
  const clean = record.url.split("?")[0]?.toLowerCase() ?? "";
  const isCloudinaryVideo =
    /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/video\/upload\//i.test(record.url);
  if (isCloudinaryVideo) {
    // Deliver adaptive-quality WebM + H.264 MP4 from Cloudinary without extra uploads
    const baseNoExt = record.url.replace(/\.(mp4|webm)$/i, "");
    const webmSrc = baseNoExt.replace("/video/upload/", "/video/upload/q_auto,vc_auto,w_1920,c_limit/") + ".webm";
    const mp4Src = baseNoExt.replace("/video/upload/", "/video/upload/q_auto,vc_h264,w_1920,c_limit/") + ".mp4";
    return [
      { src: webmSrc, type: "video/webm" },
      { src: mp4Src, type: "video/mp4" },
    ];
  }
  if (clean.endsWith(".webm")) return [{ src: record.url, type: "video/webm" }];
  if (clean.endsWith(".mp4")) return [{ src: record.url, type: "video/mp4" }];
  return [];
}

export async function getPublicHomeView(snapshotOverride?: SnapshotPayload | null) {
  const snapshot =
    snapshotOverride !== undefined ? snapshotOverride : (await getRequestPublicSnapshot()).snapshot;
  if (!snapshot) {
    return {
      home: homeContent,
      hero: {
        eyebrow: agency.location,
        heading: agency.name,
        lead: homepageHeroIntro,
        ctaLabel: homeContent.hero.cta.label,
        ctaHref: homeContent.hero.cta.href,
        poster: homepageHeroVideo.poster,
        videoSources: homepageHeroVideo.sources,
        videoEnabled: homepageHeroVideo.sources.length > 0,
        rating: agency.googleBusinessProfile.rating,
        reviewCount: agency.googleBusinessProfile.reviewCount,
      },
      leadership: leadershipContent,
      team: homepageTeam,
      testimonials: homepageTestimonials,
      blogPosts: homepageBlogPosts,
      flags: homepageFlags,
      media: homepageMedia,
      samplePackages: sampleHomePackages,
    };
  }

  const mediaMap = mediaById(snapshot);
  const { page: homePage, sections, itemsBySection } = pageSectionsFor(snapshot, "home");
  const settingsInfo = resolveSettingsRating(snapshot);
  const destinations = mapSnapshotDestinations(snapshot, mediaMap);
  const leaders = mapSnapshotLeaders(snapshot, mediaMap);
  const snapshotPosts = mapSnapshotBlogPosts(snapshot, mediaMap);

  const heroSec = sections.get("hero");
  const destSec = sections.get("destinations");
  const aboutSec = sections.get("about");
  const ratingSec = sections.get("rating");
  const gallerySec = sections.get("gallery");
  const promoSec = sections.get("promo");
  const leadershipSec = sections.get("leadership");
  const bookingSec = sections.get("booking");
  const teamSec = sections.get("team");
  const testimonialsSec = sections.get("testimonials");
  const blogSec = sections.get("blog");

  const galleryItems = gallerySec
    ? [...(itemsBySection.get(gallerySec.id) ?? [])]
        .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
        .map((item) => resolveGalleryItemImage(item, mediaMap))
        .filter((img): img is MediaImage => Boolean(img))
    : [];

  const aboutItems = aboutSec ? itemsBySection.get(aboutSec.id) ?? [] : [];
  const backItem = aboutItems.find((i) => i.item_key === "back");
  const frontItem = aboutItems.find((i) => i.item_key === "front");
  const backImg =
    backItem && typeof backItem.media_id === "string"
      ? toMediaImage(mediaMap.get(backItem.media_id), typeof backItem.label === "string" ? backItem.label : null)
      : undefined;
  const frontImg =
    frontItem && typeof frontItem.media_id === "string"
      ? toMediaImage(mediaMap.get(frontItem.media_id), typeof frontItem.label === "string" ? frontItem.label : null)
      : undefined;

  const heroPoster =
    homePage && typeof homePage.hero_media_id === "string"
      ? toMediaImage(mediaMap.get(homePage.hero_media_id))?.src
      : undefined;

  const heroVideoEnabled =
    homePage && typeof homePage.hero_video_enabled === "boolean"
      ? homePage.hero_video_enabled
      : false;
  const heroVideoRecord =
    heroVideoEnabled && homePage && typeof homePage.hero_video_media_id === "string"
      ? mediaMap.get(homePage.hero_video_media_id)
      : undefined;
  const heroVideoSources = heroVideoEnabled
    ? resolveHeroVideoSources(heroVideoRecord)
    : [];

  const home = {
    ...homeContent,
    // Sections in content_sections are per-section content overrides; publishing a single
    // section (such as Travel Gallery) must never hide unrelated homepage sections.
    sections: {
      ...homeContent.sections,
    },
    destinations: {
      ...homeContent.destinations,
      ...(destSec && typeof destSec.eyebrow === "string" ? { eyebrow: destSec.eyebrow } : {}),
      ...(destSec && typeof destSec.heading === "string" ? { lines: [destSec.heading] } : {}),
      ...(destinations ? { items: destinations } : {}),
    },
    booking: {
      ...homeContent.booking,
      ...(bookingSec && typeof bookingSec.heading === "string" ? { heading: bookingSec.heading } : {}),
    },
    about: {
      ...homeContent.about,
      ...(aboutSec && typeof aboutSec.eyebrow === "string" ? { eyebrow: aboutSec.eyebrow } : {}),
      ...(aboutSec && typeof aboutSec.heading === "string" ? { lines: [aboutSec.heading] } : {}),
      ...(aboutSec && typeof aboutSec.body === "string"
        ? { body: aboutSec.body }
        : settingsInfo
          ? {
              body: `${settingsInfo.name} is based at ${settingsInfo.address}, and is rated ${settingsInfo.rating.toFixed(1)} out of ${agency.googleBusinessProfile.scale} on Google from ${settingsInfo.count} reviews.`,
            }
          : {}),
      ...(aboutSec && typeof aboutSec.cta_label === "string" && typeof aboutSec.cta_href === "string"
        ? { cta: { label: aboutSec.cta_label, href: aboutSec.cta_href } }
        : {}),
      images: {
        back: backImg ?? homeContent.about.images.back,
        front: frontImg ?? homeContent.about.images.front,
      },
    },
    rating: {
      ...homeContent.rating,
      ...(ratingSec && typeof ratingSec.eyebrow === "string" ? { eyebrow: ratingSec.eyebrow } : {}),
      ...(ratingSec && typeof ratingSec.heading === "string" ? { lines: [ratingSec.heading] } : {}),
      ...(settingsInfo
        ? { score: settingsInfo.rating, reviewCount: settingsInfo.count, url: settingsInfo.url }
        : {}),
    },
    gallery: {
      ...homeContent.gallery,
      ...(gallerySec && typeof gallerySec.heading === "string"
        ? {
            heading: {
              ...homeContent.gallery.heading,
              ...(typeof gallerySec.eyebrow === "string" ? { eyebrow: gallerySec.eyebrow } : {}),
              lines: [gallerySec.heading],
            },
          }
        : {}),
      ...(galleryItems.length > 0 ? { items: galleryItems } : {}),
    },
    promo: {
      ...homeContent.promo,
      ...(promoSec && typeof promoSec.eyebrow === "string" ? { eyebrow: promoSec.eyebrow } : {}),
      ...(promoSec && typeof promoSec.heading === "string" ? { lines: [promoSec.heading] } : {}),
      ...(promoSec && typeof promoSec.cta_label === "string" && typeof promoSec.cta_href === "string"
        ? { cta: { label: promoSec.cta_label, href: promoSec.cta_href } }
        : {}),
    },
  };

  const leadership = {
    ...leadershipContent,
    ...(leadershipSec && typeof leadershipSec.eyebrow === "string" ? { eyebrow: leadershipSec.eyebrow } : {}),
    ...(leadershipSec && typeof leadershipSec.heading === "string" ? { heading: leadershipSec.heading } : {}),
    ...(leaders ? { members: leaders } : {}),
  };

  const blogPosts: readonly HomeBlogPost[] =
    snapshotPosts.length > 0
      ? snapshotPosts.slice(0, 4).map((post) => ({
          title: post.title,
          image: post.featuredImage.src,
          imageAlt: post.featuredImage.alt,
          href: `/blog/${post.slug}`,
          date: post.publishedAt,
        }))
      : homepageBlogPosts;

  const teamItems = teamSec
    ? (itemsBySection.get(teamSec.id) ?? [])
        .filter((i) => typeof i.label === "string")
        .map((i) => {
          const img = typeof i.media_id === "string" ? toMediaImage(mediaMap.get(i.media_id)) : undefined;
          return {
            name: String(i.label),
            role: typeof i.body === "string" ? i.body : "",
            image: img?.src ?? homepageTeam[0]?.image ?? FALLBACK_IMAGE_SRC,
            imageAlt: img?.alt ?? String(i.label),
          };
        })
    : [];

  const testimonialItems = testimonialsSec
    ? (itemsBySection.get(testimonialsSec.id) ?? [])
        .filter((i) => typeof i.body === "string" && typeof i.label === "string")
        .map((i) => ({
          quote: String(i.body),
          author: String(i.label),
          detail: "Verified Guest",
        }))
    : [];

  return {
    home,
    hero: {
      eyebrow: heroSec && typeof heroSec.eyebrow === "string" ? heroSec.eyebrow : agency.location,
      heading: heroSec && typeof heroSec.heading === "string" ? heroSec.heading : settingsInfo?.name ?? agency.name,
      lead: heroSec && typeof heroSec.body === "string" ? heroSec.body : homepageHeroIntro,
      ctaLabel: heroSec && typeof heroSec.cta_label === "string" ? heroSec.cta_label : homeContent.hero.cta.label,
      ctaHref: heroSec && typeof heroSec.cta_href === "string" ? heroSec.cta_href : homeContent.hero.cta.href,
      poster: heroPoster ?? homepageHeroVideo.poster,
      videoSources: heroVideoSources.length > 0 ? heroVideoSources : homepageHeroVideo.sources,
      videoEnabled: heroVideoSources.length > 0 || homepageHeroVideo.sources.length > 0,
      rating: settingsInfo?.rating ?? agency.googleBusinessProfile.rating,
      reviewCount: settingsInfo?.count ?? agency.googleBusinessProfile.reviewCount,
    },
    leadership,
    team: teamItems.length > 0 ? teamItems : homepageTeam,
    testimonials: testimonialItems.length > 0 ? testimonialItems : homepageTestimonials,
    blogPosts,
    flags: homepageFlags,
    media: homepageMedia,
    samplePackages: sampleHomePackages,
  };
}

export async function getPublicAboutView(snapshotOverride?: SnapshotPayload | null): Promise<{
  about: AboutContent;
  hero: InnerHeroContent;
  leadership: typeof leadershipContent;
  agencyName: string;
}> {
  const snapshot =
    snapshotOverride !== undefined ? snapshotOverride : (await getRequestPublicSnapshot()).snapshot;
  if (!snapshot) {
    return {
      about: aboutContent,
      hero: innerPages.about,
      leadership: leadershipContent,
      agencyName: agency.name,
    };
  }

  const mediaMap = mediaById(snapshot);
  const { page, sections } = pageSectionsFor(snapshot, "about");
  const settingsInfo = resolveSettingsRating(snapshot);
  const leaders = mapSnapshotLeaders(snapshot, mediaMap);
  const introSec = sections.get("intro");
  const ratingSec = sections.get("rating");
  const ctaSec = sections.get("cta");
  const leadershipSec = sections.get("leadership");

  const about: AboutContent = {
    ...aboutContent,
    seo: {
      title: page && typeof page.seo_title === "string" ? page.seo_title : aboutContent.seo.title,
      description: page && typeof page.seo_description === "string" ? page.seo_description : aboutContent.seo.description,
    },
    intro: {
      ...aboutContent.intro,
      ...(introSec && typeof introSec.eyebrow === "string" ? { eyebrow: introSec.eyebrow } : {}),
      ...(introSec && typeof introSec.heading === "string" ? { heading: introSec.heading } : {}),
      ...(introSec && typeof introSec.body === "string"
        ? { paragraphs: introSec.body.split(/\n{2,}/).filter(Boolean) }
        : {}),
      ...(settingsInfo ? { detail: { label: aboutContent.intro.detail.label, value: settingsInfo.address } } : {}),
    },
    rating: {
      ...aboutContent.rating,
      ...(ratingSec && typeof ratingSec.eyebrow === "string" ? { eyebrow: ratingSec.eyebrow } : {}),
      ...(ratingSec && typeof ratingSec.heading === "string" ? { title: ratingSec.heading } : {}),
      ...(ratingSec && typeof ratingSec.body === "string" ? { lede: ratingSec.body } : {}),
    },
    cta: {
      ...aboutContent.cta,
      ...(ctaSec && typeof ctaSec.heading === "string" ? { heading: ctaSec.heading } : {}),
      ...(ctaSec && typeof ctaSec.body === "string" ? { description: ctaSec.body } : {}),
      ...(ctaSec && typeof ctaSec.cta_label === "string" && typeof ctaSec.cta_href === "string"
        ? { button: { label: ctaSec.cta_label, href: ctaSec.cta_href } }
        : {}),
    },
  };

  return {
    about,
    hero: resolveHero(innerPages.about, page, mediaMap),
    leadership: {
      ...leadershipContent,
      ...(leadershipSec && typeof leadershipSec.eyebrow === "string" ? { eyebrow: leadershipSec.eyebrow } : {}),
      ...(leadershipSec && typeof leadershipSec.heading === "string" ? { heading: leadershipSec.heading } : {}),
      ...(leaders ? { members: leaders } : {}),
    },
    agencyName: settingsInfo?.name ?? agency.name,
  };
}

export async function getPublicContactView(snapshotOverride?: SnapshotPayload | null) {
  const snapshot =
    snapshotOverride !== undefined ? snapshotOverride : (await getRequestPublicSnapshot()).snapshot;
  if (!snapshot) {
    return {
      contact: contactContent,
      hero: innerPages.contact,
      agencyName: agency.name,
    };
  }

  const mediaMap = mediaById(snapshot);
  const { page, sections } = pageSectionsFor(snapshot, "contact");
  const settingsInfo = resolveSettingsRating(snapshot);
  const introSec = sections.get("intro");
  const locationSec = sections.get("location");

  const details: ContactDetail[] = [...contactContent.details];
  if (settingsInfo) {
    const officeIndex = details.findIndex((d) => d.id === "office");
    if (officeIndex >= 0) {
      details[officeIndex] = { ...details[officeIndex], value: settingsInfo.address };
    }
    if (settingsInfo.email) {
      const emailIndex = details.findIndex((d) => d.kind === "email");
      const emailDetail: ContactDetail = {
        id: "email",
        kind: "email",
        label: emailIndex >= 0 ? details[emailIndex].label : "Email us",
        value: settingsInfo.email,
        href: `mailto:${settingsInfo.email}`,
      };
      if (emailIndex >= 0) details[emailIndex] = emailDetail;
      else details.push(emailDetail);
    }
  }

  if (snapshot.resources.phones.length > 0) {
    const sortedPhones = [...snapshot.resources.phones].sort(
      (a, b) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) || a.position - b.position,
    );
    const primary = sortedPhones[0];
    const extras = sortedPhones.slice(1);
    if (primary && typeof primary.display === "string" && typeof primary.number === "string") {
      const phoneIndex = details.findIndex((d) => d.kind === "phone");
      const phoneDetail: ContactDetail = {
        id: "phone",
        kind: "phone",
        label: typeof primary.label === "string" ? primary.label : "Call us",
        value: primary.display,
        href: `tel:${primary.number}`,
        ...(extras.length > 0
          ? {
              more: extras
                .filter((p) => typeof p.display === "string" && typeof p.number === "string")
                .map((p) => ({ value: String(p.display), href: `tel:${String(p.number)}` })),
            }
          : {}),
      };
      if (phoneIndex >= 0) details[phoneIndex] = phoneDetail;
      else details.push(phoneDetail);
    }
  }

  const mapEmbedUrl =
    locationSec && typeof locationSec.cta_href === "string" && isEmbeddableMapUrl(locationSec.cta_href)
      ? locationSec.cta_href
      : contactContent.location.embedUrl;

  const contact = {
    ...contactContent,
    seo: {
      title: page && typeof page.seo_title === "string" ? page.seo_title : contactContent.seo.title,
      description: page && typeof page.seo_description === "string" ? page.seo_description : contactContent.seo.description,
    },
    intro: {
      ...contactContent.intro,
      ...(introSec && typeof introSec.eyebrow === "string" ? { eyebrow: introSec.eyebrow } : {}),
      ...(introSec && typeof introSec.heading === "string" ? { heading: introSec.heading } : {}),
      ...(introSec && typeof introSec.body === "string" ? { lead: introSec.body } : {}),
    },
    details,
    location: {
      ...contactContent.location,
      ...(locationSec && typeof locationSec.eyebrow === "string" ? { eyebrow: locationSec.eyebrow } : {}),
      ...(locationSec && typeof locationSec.heading === "string" ? { heading: locationSec.heading } : {}),
      ...(settingsInfo ? { address: settingsInfo.address } : {}),
      embedUrl: mapEmbedUrl,
    },
  };

  return {
    contact,
    hero: resolveHero(innerPages.contact, page, mediaMap),
    agencyName: settingsInfo?.name ?? agency.name,
  };
}

function resolveSnapshotCategories(snapshot: SnapshotPayload) {
  const snapshotCategories = snapshot.resources.categories
    .filter((c) => typeof c.slug === "string" && typeof c.label === "string")
    .map((c) => ({ slug: String(c.slug), label: String(c.label) }));
  return snapshotCategories.length > 0 ? snapshotCategories : blogCategories;
}

export async function getPublicBlogIndexView(snapshotOverride?: SnapshotPayload | null) {
  const snapshot =
    snapshotOverride !== undefined ? snapshotOverride : (await getRequestPublicSnapshot()).snapshot;
  const staticPosts = getPublishedPosts();
  const fallbackTitle = `Travel Journal | ${agency.name}`;
  const fallbackDescription =
    "Destination guides, travel planning insights and journey stories from the Royal Castellane editorial team. Inspiration for your next trip.";

  if (!snapshot) {
    return {
      posts: staticPosts,
      categories: blogCategories,
      hero: innerPages.blog,
      seoTitle: fallbackTitle,
      seoDescription: fallbackDescription,
    };
  }

  const mediaMap = mediaById(snapshot);
  const { page } = pageSectionsFor(snapshot, "blog");
  const settingsInfo = resolveSettingsRating(snapshot);
  const snapshotPosts = mapSnapshotBlogPosts(snapshot, mediaMap);
  const posts = snapshotPosts.length > 0 ? snapshotPosts : staticPosts;

  return {
    posts,
    categories: resolveSnapshotCategories(snapshot),
    hero: resolveHero(innerPages.blog, page, mediaMap),
    seoTitle:
      page && typeof page.seo_title === "string"
        ? page.seo_title
        : `Travel Journal | ${settingsInfo?.name ?? agency.name}`,
    seoDescription:
      page && typeof page.seo_description === "string" ? page.seo_description : fallbackDescription,
  };
}

export async function getPublicBlogPostView(
  slug: string,
  snapshotOverride?: SnapshotPayload | null,
): Promise<{
  post: BlogPost;
  allPublished: readonly BlogPost[];
  categories: ReadonlyArray<{ slug: string; label: string }>;
  heroImage: MediaImage;
} | null> {
  const snapshot =
    snapshotOverride !== undefined ? snapshotOverride : (await getRequestPublicSnapshot()).snapshot;
  if (snapshot) {
    const mediaMap = mediaById(snapshot);
    const snapshotPosts = mapSnapshotBlogPosts(snapshot, mediaMap);
    if (snapshotPosts.length > 0) {
      const post = snapshotPosts.find((p) => p.slug === slug) ?? null;
      if (!post) return null;
      const { page } = pageSectionsFor(snapshot, "blog");
      const hero = resolveHero(innerPages.blog, page, mediaMap);
      return {
        post,
        allPublished: snapshotPosts,
        categories: resolveSnapshotCategories(snapshot),
        heroImage: hero.image ?? defaultHeroImage,
      };
    }
  }

  const post = getPostBySlug(slug);
  if (!post) return null;
  return {
    post,
    allPublished: getPublishedPosts(),
    categories: blogCategories,
    heroImage: defaultHeroImage,
  };
}

export async function getPublicBlogSlugs(snapshotOverride?: SnapshotPayload | null): Promise<{ slug: string }[]> {
  const snapshot = snapshotOverride !== undefined ? snapshotOverride : await requestActiveSnapshot();
  if (snapshot) {
    const mediaMap = mediaById(snapshot);
    const snapshotPosts = mapSnapshotBlogPosts(snapshot, mediaMap);
    if (snapshotPosts.length > 0) {
      return snapshotPosts.map((p) => ({ slug: p.slug }));
    }
  }
  return getPublishedPosts().map((post) => ({ slug: post.slug }));
}
