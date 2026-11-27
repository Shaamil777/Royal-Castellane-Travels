/**
 * Blog content model and data for Royal Castellane Holidays.
 *
 * Everything the blog pages need is defined here: types, category metadata,
 * helper functions, and the posts collection. Pages and components render these
 * objects and hard-code no text or image paths, so a CMS can later return the
 * same shape without requiring any component changes.
 *
 * The posts collection starts empty. Add posts only when real, verified content
 * is ready for publication. Do not add fake, placeholder, or lorem ipsum content.
 */

// ---------------------------------------------------------------------------
// Category
// ---------------------------------------------------------------------------

/** Union of all valid blog category slugs. */
export type BlogCategory =
  | "destinations"
  | "kerala"
  | "travel-tips"
  | "experiences"
  | "planning"
  | "sustainability";

/** Display labels paired with each category slug. */
export const blogCategories: readonly { slug: BlogCategory; label: string }[] = [
  { slug: "destinations", label: "Destinations" },
  { slug: "kerala", label: "Kerala" },
  { slug: "travel-tips", label: "Travel Tips" },
  { slug: "experiences", label: "Experiences" },
  { slug: "planning", label: "Planning" },
  { slug: "sustainability", label: "Sustainability" },
] as const;

// ---------------------------------------------------------------------------
// Content blocks
// ---------------------------------------------------------------------------

/**
 * Discriminated union for structured article body content. Using typed blocks
 * instead of raw HTML keeps content portable and CMS-friendly.
 */
export type ContentBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: 2 | 3 | 4; text: string }
  | {
      type: "image";
      src: string;
      alt: string;
      width: number;
      height: number;
      /** Optional caption displayed beneath the image. */
      caption?: string;
    }
  | { type: "list"; style: "bullet" | "numbered"; items: readonly string[] };

// ---------------------------------------------------------------------------
// BlogPost
// ---------------------------------------------------------------------------

/** A single blog article. All required fields must come from real, verified content. */
export type BlogPost = Readonly<{
  /** URL-safe identifier used to build the article's path, e.g. "kerala-backwaters-guide". */
  slug: string;

  /** Article title as it appears in headings and browser tabs. */
  title: string;

  /** Short summary used in listing cards and meta description fallback. */
  excerpt: string;

  /**
   * Hero image for the article. The optional `focal` property follows the
   * FocalPoint pattern from content/media.ts: percentages of the image
   * ({ x: 50, y: 50 } is the centre).
   */
  featuredImage: Readonly<{
    src: string;
    alt: string;
    width: number;
    height: number;
    focal?: Readonly<{ x: number; y: number }>;
  }>;

  /** Category this post belongs to. */
  category: BlogCategory;

  /** Publication date as an ISO 8601 date string, e.g. "2025-01-15". */
  publishedAt: string;

  /** Last-updated date as an ISO 8601 date string. Only set when the article has genuinely been revised. */
  updatedAt?: string;

  /**
   * Article author.
   * @warning Only add when the person is real and verified.
   */
  author?: Readonly<{
    name: string;
    /** Job title or descriptor, e.g. "Travel Writer". */
    role?: string;
  }>;

  /**
   * Estimated reading time in minutes.
   * @remarks Only set when calculated from real body content.
   */
  readingTime?: number;

  /** Structured article body. Render each block according to its `type` discriminant. */
  content: readonly ContentBlock[];

  /** Overrides `title` in the `<title>` tag and OpenGraph title when set. */
  seoTitle?: string;

  /** Overrides `excerpt` in the meta description and OpenGraph description when set. */
  seoDescription?: string;

  /** "published" posts are publicly visible; "draft" posts are excluded from all public routes. */
  status: "published" | "draft";

  /** Mark as true to surface the post in featured/highlighted contexts. */
  featured?: boolean;
}>;

// ---------------------------------------------------------------------------
// Posts collection
// ---------------------------------------------------------------------------

/**
 * All blog posts. Initially empty — add entries only when real, verified
 * content is ready. Draft posts are accepted here but are excluded by the
 * helper functions below.
 */
export const blogPosts: readonly BlogPost[] = [];

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

/**
 * Returns all published posts sorted newest-first by `publishedAt`.
 * Draft posts are never included.
 */
export function getPublishedPosts(): readonly BlogPost[] {
  return blogPosts
    .filter((post) => post.status === "published")
    .slice()
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
}

/**
 * Looks up a single published post by its slug.
 * Returns `undefined` when no published post matches — callers should invoke
 * `notFound()` in that case.
 */
export function getPostBySlug(slug: string): BlogPost | undefined {
  return getPublishedPosts().find((post) => post.slug === slug);
}
