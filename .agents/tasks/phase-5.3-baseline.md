# Phase 5.3 — Baseline Snapshot

## Git State

| Field       | Value                                                            |
|-------------|------------------------------------------------------------------|
| Branch      | `main`                                                           |
| HEAD commit | `b98c8ff` — docs: add Phase 5.2 QA report and task documents     |
| Tree status | **Dirty** — one untracked file: `.agents/tasks/blog-phase5.2.1-investigation.md` |

---

## Next.js Docs Read

Files consulted (from `node_modules/next/dist/docs/`):

1. `01-app/03-api-reference/03-file-conventions/dynamic-routes.md`
2. `01-app/03-api-reference/04-functions/generate-static-params.md`
3. `01-app/03-api-reference/04-functions/generate-metadata.md`
4. `01-app/03-api-reference/02-components/image.md`

---

## Version-Specific Constraints

### Dynamic route `params` are Promises (breaking change from v14→v15+)

`params` passed to `page.tsx`, `layout.tsx`, and `generateMetadata` are **asynchronous** (`Promise<{ slug: string }>`).
You must `await params` before accessing properties:

```tsx
// CORRECT
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
}

// ALSO CORRECT (client components)
'use client'
import { use } from 'react'
const { slug } = use(params)
```

The docs note: "In version 14 and earlier, `params` was a synchronous prop. To help with backwards compatibility, you can still access it synchronously in Next.js 15, but this behavior will be deprecated in the future."

### `generateStaticParams`

- Must return `{ slug: string }[]`
- Must always return an array (even empty) or the route renders dynamically
- For this project: return published post slugs from `getPublishedPosts()`

```tsx
export async function generateStaticParams() {
  return getPublishedPosts().map((post) => ({ slug: post.slug }))
}
```

### `generateMetadata`

- Must be an **async** function in a Server Component
- Cannot coexist with a static `metadata` export in the same file
- `params` is also a Promise here — must `await params`

```tsx
export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params
  const post = getPostBySlug(slug)
  if (!post) return {}
  return { title: post.seoTitle ?? post.title, description: post.seoDescription ?? post.excerpt }
}
```

### `next/image` Component

- Use `<Image>` from `next/image`, not `<img>` tags, for all article images
- `priority` prop is **deprecated** in this version — use `preload={true}` or `loading="eager"` instead
- `fill` prop requires the parent element to have `position: relative/absolute/fixed`
- Always specify `width` and `height` unless using `fill`
- `onLoadingComplete` is deprecated — use `onLoad` instead (requires `'use client'`)
- For local images in `/public`, `width` + `height` are required unless `fill` is used
- `sizes` prop should be set on responsive/fill images to generate correct `srcset`

### Server Components (default in App Router)

- `page.tsx` for `/blog/[slug]` should be a Server Component (no `'use client'`)
- Any interactive parts (e.g. copy link button) must be extracted to separate Client Component files
- `generateMetadata` and `generateStaticParams` are only valid exports from Server Component files

### `notFound()`

- Call `notFound()` from `next/navigation` for unknown slugs and draft/unpublished articles
- This triggers the nearest `not-found.tsx` or returns a 404 response

---

## Summary for Implementation

| Concern | Requirement |
|---|---|
| `params` access | `await params` in every async context |
| Static generation | `generateStaticParams()` returning published slugs |
| SEO | `generateMetadata()` async, await params, return Metadata |
| Featured image | `<Image>` with `width`/`height` or `fill` + parent `position:relative` |
| Priority image | Use `loading="eager"` not deprecated `priority` prop |
| Draft articles | `notFound()` if `post.status !== 'published'` |
| Unknown slugs | `notFound()` if `getPostBySlug()` returns null/undefined |
| Client interactivity | Extract to separate `'use client'` component files |
