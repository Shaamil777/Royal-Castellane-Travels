# Phase 5.1 — Blog Architecture & Content Model

## 1. Safety Check Results

| Check | Expected | Actual | Result |
|-------|----------|--------|--------|
| Branch | `main` | `main` | ✅ Pass |
| Working tree | Clean (AGENTS.md untracked only) | Untracked: `.agents/` only | ✅ Pass |
| Latest commit | starts with `cb57db3` | `cb57db3 feat: complete About page customization` | ✅ Pass |

## 2. Next.js Version & Type Definitions Consulted

**Version:** Next.js 16.4.6 (Turbopack)

Type definitions read:
- `node_modules/next/dist/server/request/params.d.ts` — confirms `params` is `Promise<Params>` via `createServerParamsForRoute` and similar functions; `Params = Record<string, ParamValue>`
- `node_modules/next/dist/lib/metadata/types/metadata-interface.d.ts` — confirms `Metadata` interface shape including `openGraph`, `title`, `description`
- `node_modules/next/dist/client/components/navigation.d.ts` — confirms `notFound` is re-exported from `navigation.react-server`

Docs read:
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/dynamic-routes.md` — confirms `params: Promise<{ slug: string }>` for `[slug]` routes; server components `await params`
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-static-params.md` — confirms `generateStaticParams` returns `{ slug: string }[]`; empty array is valid and means all paths render at first request

## 3. Files Created

### `content/blog.ts`

```typescript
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

export type BlogCategory =
  | "destinations"
  | "kerala"
  | "travel-tips"
  | "experiences"
  | "planning"
  | "sustainability";

export const blogCategories: readonly { slug: BlogCategory; label: string }[] = [
  { slug: "destinations", label: "Destinations" },
  { slug: "kerala", label: "Kerala" },
  { slug: "travel-tips", label: "Travel Tips" },
  { slug: "experiences", label: "Experiences" },
  { slug: "planning", label: "Planning" },
  { slug: "sustainability", label: "Sustainability" },
] as const;

export type ContentBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: 2 | 3 | 4; text: string }
  | { type: "image"; src: string; alt: string; width: number; height: number; caption?: string }
  | { type: "list"; style: "bullet" | "numbered"; items: readonly string[] };

export type BlogPost = Readonly<{
  slug: string;
  title: string;
  excerpt: string;
  featuredImage: Readonly<{
    src: string; alt: string; width: number; height: number;
    focal?: Readonly<{ x: number; y: number }>;
  }>;
  category: BlogCategory;
  publishedAt: string;
  updatedAt?: string;
  /** @warning Only add when the person is real and verified. */
  author?: Readonly<{ name: string; role?: string }>;
  /** @remarks Only set when calculated from real body content. */
  readingTime?: number;
  content: readonly ContentBlock[];
  seoTitle?: string;
  seoDescription?: string;
  status: "published" | "draft";
  featured?: boolean;
}>;

export const blogPosts: readonly BlogPost[] = [];

export function getPublishedPosts(): readonly BlogPost[] {
  return blogPosts
    .filter((post) => post.status === "published")
    .slice()
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
}

export function getPostBySlug(slug: string): BlogPost | undefined {
  return getPublishedPosts().find((post) => post.slug === slug);
}
```

### `app/blog/[slug]/page.tsx`

```typescript
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedPosts, getPostBySlug } from "@/content/blog";

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return getPublishedPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return { title: "Post Not Found", description: "" };
  const title = post.seoTitle ?? post.title;
  const description = post.seoDescription ?? post.excerpt;
  return { title, description, openGraph: { title, description, type: "article" } };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();
  return (
    <main>
      <h1>{post.title}</h1>
      <p>{post.excerpt}</p>
      {/* TODO Phase 5.3: replace with full article UI */}
    </main>
  );
}
```

## 4. BlogPost Type Design Decisions

- **`Readonly<{...}>`** wraps the whole type, matching the pattern in `content/about.ts` and `content/agency.ts`. Nested objects (`featuredImage`, `author`, `focal`) are individually `Readonly<{}>` for consistent immutability.
- **`featuredImage.focal`** reuses the `FocalPoint` pattern from `content/media.ts` (`{ x: number; y: number }` as percentages), so image cropping logic can be shared with existing components.
- **`publishedAt` and `updatedAt`** are plain `string` (ISO 8601). Using `Date` objects would cause serialization issues with `as const` and CMS round-trips.
- **`author`** is optional and carries a JSDoc `@warning` to prevent invented authors, matching the project's convention of only including verified facts.
- **`readingTime`** is optional with a `@remarks` tag explaining it must be calculated, not guessed.
- **`status`** is `"published" | "draft"` rather than a boolean `published` flag, keeping the intent explicit and extensible (a future `"archived"` value would not break existing code).
- **`featured`** is optional `boolean`, consistent with how the project uses optional flags elsewhere.
- **`seoTitle` and `seoDescription`** are optional overrides. When absent, `generateMetadata` falls back to `title` and `excerpt`, avoiding duplication.

## 5. ContentBlock Union Rationale

A discriminated union on `type` was chosen instead of raw HTML strings because:
1. Each block type is independently renderable and testable.
2. TypeScript narrows exhaustively on `type`, so adding a new block type produces a compile error at every renderer that doesn't handle it.
3. Blocks map directly to CMS field types (rich text, heading, media, list), making future migration mechanical.
4. Heading `level` is restricted to `2 | 3 | 4` (excluding `h1`, which belongs to the page title, not the article body).

## 6. Dynamic Route Behaviour

- **Empty `generateStaticParams`:** When `blogPosts` is empty, `generateStaticParams` returns `[]`. Per the Next.js 16 docs, an empty array is valid and means all slugs are rendered on first request rather than at build time. No build-time 404s occur.
- **`notFound()` for unknown slugs:** `getPostBySlug` only searches published posts. Any slug that doesn't match a published post triggers `notFound()`, which renders Next.js's built-in 404 page.
- **Draft exclusion:** `getPublishedPosts()` filters to `status === "published"` before any slug lookup or static-params generation. Drafts are never accessible via `/blog/[slug]`.
- **Build output symbol:** The route shows as `● /blog/[slug]` (SSG with generateStaticParams), not `ƒ` (dynamic server rendering), which is the correct behaviour for a static-params route that currently has no entries.

## 7. SEO Metadata Handling

`generateMetadata` awaits `params` (required in Next.js 16), looks up the post via `getPostBySlug`, then:
- Returns `{ title: "Post Not Found", description: "" }` when the post is missing, rather than throwing. The page component calls `notFound()`, but `generateMetadata` never throws so Next.js can still render metadata for the 404 boundary.
- Uses `seoTitle ?? title` and `seoDescription ?? excerpt` as fallbacks, so authors can optionally override without duplicating content.
- Sets `openGraph.type: "article"` which is semantically correct for blog posts.

## 8. TypeScript Check

**Command:** `npx tsc --noEmit`
**Exit code:** `0`
**Output:** No errors or warnings.

## 9. Next.js Build

**Command:** `npx next build`
**Exit code:** `0`

**Route table excerpt:**
```
Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /about              ← still present as static ✅
├ ○ /blog
├ ○ /blog-2colum
├ ○ /blog-details
├ ○ /blog-list
├ ● /blog/[slug]        ← new route, SSG with generateStaticParams ✅
├ ○ /contact
...
○  (Static)  prerendered as static content
●  (SSG)     prerendered as static HTML (uses generateStaticParams)
```

- `/about` is `○` (static) — unchanged ✅
- `/blog/[slug]` is `●` (SSG) — correct for a `generateStaticParams` route ✅
- No TypeScript errors, no build errors, no warnings about the new files.

## 10. Decisions & Notes

- **No import from agency.ts or about.ts:** `blog.ts` is standalone. It does not need agency branding or about-page content.
- **`blogPosts` is `readonly BlogPost[]`, not `const` with `as const`:** `as const` on a large array of objects with complex types can produce overly narrow inference that fights with the `BlogPost` type annotation. Using `readonly BlogPost[]` with an explicit type annotation is idiomatic for mutable-at-definition, immutable-at-runtime collections.
- **`getPublishedPosts()` uses `.slice()` before `.sort()`:** `Array.prototype.sort` mutates in place. Since `blogPosts` is `readonly`, TypeScript prevents direct mutation, but `.slice()` makes the intent explicit and avoids a potential runtime error if the array ever comes from a non-readonly source.
- **No new npm dependencies** were introduced.
- **No existing files were modified.**
