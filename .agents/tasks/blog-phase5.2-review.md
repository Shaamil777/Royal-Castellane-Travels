# Phase 5.2 Code Review — Blog Listing + Editorial Content + Navigation

**Commit:** `9c6d456`  
**Base:** `15c3000`  
**Files changed:** `app/blog/page.tsx`, `components/BlogFilter.tsx`, `content/blog.ts`, `content/site.ts`, `public/assets/css/agency-brand.css`

---

## 1. BlogPost type contract

The `BlogPost` type in `content/blog.ts` is unchanged from the Phase 5.1 shape (confirmed via diff: only the comment block above the empty array was removed and the array populated). All six articles use only fields declared in the type: `slug`, `title`, `excerpt`, `featuredImage` (with optional `focal`), `category`, `publishedAt`, `author`, `readingTime`, `featured`, `status`, `seoTitle`, `seoDescription`, `content`. No fields outside the type are used. **Pass.**

---

## 2. Server / client boundary

`app/blog/page.tsx`: the `'use client'` directive that existed in the previous version is removed; the file now has no directive, making it a server component. It exports `metadata`, which is only valid in a server component. **Pass.**

`components/BlogFilter.tsx`: first line is `'use client'`. **Pass.**

---

## 3. Data flow

`getPublishedPosts()` is called inside `BlogPage()` (server component, line 23). The resulting `posts` array is passed as the `posts` prop to `<BlogFilter posts={posts} />`. No data fetching occurs inside the client component. **Pass.**

---

## 4. Dynamic routing

Every article link in `BlogFilter.tsx` uses `` href={`/blog/${post.slug}`} ``. This applies to:
- `FeaturedCard`: title link and "Read Article" link (lines 34, 46).
- `ArticleCard`: image wrapper link and title link (lines 73, 82).

No static `/blog-details` or hardcoded href is present. **Pass.**

---

## 5. Image paths

Images referenced in `content/blog.ts`:

| Article | Path | Exists in public/ |
|---|---|---|
| Kerala Backwaters | `blog-lagoon.webp` | ✓ |
| Planning journey | `blog-airport.webp` | ✓ |
| Mountain escapes | `blog-mountain-viewpoint.webp` | ✓ |
| Slow travel | `blog-lake-camping.webp` | ✓ |
| Ten habits | `kerala-backwaters.webp` | ✓ |
| Travelling with less impact | `swiss-alps.webp` | ✓ |

All six images are confirmed present in `public/assets/images/royal-castellane/`. Image subjects match article topics (lagoon→backwaters, airport→planning, mountain viewpoint→mountains, lake camping→slow travel, kerala backwaters→travel tips, swiss alps→sustainability). **Pass.**

---

## 6. CSS

The diff adds a single block starting after line 3947 of `agency-brand.css`, immediately after the closing brace of the `rc-about-*` `@media (prefers-reduced-motion: reduce)` block. No existing CSS lines are modified. All new selectors use the `rc-blog-*` namespace. Variable references (`--color-primary`, `--color-gold`, `--brand-ink`, `--text-color`, `--theme-bg-color2`, `--title-font`, `--text-font`) match names used in the existing `rc-about-*` block. All layout rules are written mobile-first; breakpoints use `min-width: 768px` (consistent with the `rc-about-*` pattern which uses 767px for max-width; the blog uses min-width 768px which is the equivalent min-width side). Reduced-motion support is present in a `@media (prefers-reduced-motion: no-preference)` block covering all animated transforms. **Pass.**

---

## 7. Navigation

`content/site.ts` diff: the comment and `visible: false` on the Blog nav entry are replaced with `visible: true`. No other nav items are touched. The `visibleNav` helper (unchanged) already filters items where `visible !== false`, so Blog now appears in both header and footer nav. **Pass.**

---

## 8. Restricted files

`git diff HEAD~1 HEAD` for `components/InnerHero.tsx`, `components/Header.tsx`, `components/Footer.tsx`, `components/MobileMenu.tsx`, `app/page.tsx`, `app/about/page.tsx`, `app/contact/page.tsx`, `components/RevealOnView.tsx` returns no output — none of these files were modified. **Pass.**

---

## 9. Dependencies

`git diff HEAD~1 HEAD -- package.json package-lock.json` returns no output. No new packages added. **Pass.**

---

## 10. Content quality

- **Article count:** 6 articles. **Pass.**
- **Slugs:** All six are unique URL-safe strings. **Pass.**
- **publishedAt dates:** `2025-03-12`, `2025-01-20`, `2024-11-05`, `2024-09-18`, `2024-07-30`, `2024-05-14` — all past dates. **Pass.**
- **featured:** Exactly one article has `featured: true` (Kerala Backwaters). **Pass.**
- **Content quality:** Articles contain realistic, specific travel content — named locations, practical information, structured headings and lists. No lorem ipsum, no fake agency history, no invented statistics, no fake testimonials. Author is `"Royal Castellane Editorial"` throughout — consistent editorial attribution without inventing an individual. **Pass.**
- **readingTime:** Values of 4–6 minutes are consistent with the word counts in each article's `content` array (confirmed by inspection: Kerala article has ~6 paragraphs plus lists, planning article ~5 paragraphs). **Pass.**
- **status:** All six articles have `status: "published"`. **Pass.**
- **categories:** `kerala`, `planning`, `destinations`, `experiences`, `travel-tips`, `sustainability` — all are values declared in the `BlogCategory` union. **Pass.**

---

## 11. SEO

`app/blog/page.tsx` exports `metadata` with:
- `title`: `"Travel Journal | ${agency.name}"` (uses live agency name)
- `description`: descriptive copy, no keyword stuffing
- `openGraph.title`, `openGraph.description`, `openGraph.type: "website"`

**Pass.**

---

## 12. Accessibility

- **Semantic elements:** All cards use `<article>` with `aria-label`. Filter uses `<section aria-label>`. Featured section uses `aria-labelledby` pointing to an `id`. **Pass.**
- **Heading hierarchy:** Page has InnerHero (which owns its heading), then `<h2>` for intro, then `<h2>` for the featured article title, then `<h3>` for article card titles. This is correct. **Pass.**
- **Keyboard-accessible links:** All `<Link>` elements are standard anchor elements. Filter buttons have `aria-pressed`. Focus-visible outlines are defined in CSS for all interactive elements (`.rc-blog-filter__chip:focus-visible`, `.rc-blog-featured__title a:focus-visible`, `.rc-blog-featured__link:focus-visible`, `.rc-blog-card__title a:focus-visible`). **Pass.**
- **Alt text:** All `<img>` elements use `post.featuredImage.alt` from the data. All six alt values in the data are specific and meaningful (not empty, not "image", not repeating the filename). **Pass.**
- **Reduced-motion:** Animations (image scale transforms) are wrapped in `@media (prefers-reduced-motion: no-preference)`. **Pass.**
- **Category chip minimum touch target:** `.rc-blog-filter__chip` has `min-height: 44px`. **Pass.**
- **Image link in card has `aria-hidden="true" tabIndex={-1}`** so screen readers and keyboard users are not presented with a duplicate/empty link on the card image. **Pass.**

---

## 13. Empty state

`BlogFilter` renders `<div className="rc-blog-empty" role="status"><p>No articles in this category yet.</p></div>` when `gridPosts.length === 0`. The server component also has its own empty state branch when `posts.length === 0`. **Pass.**

---

## Summary

All 13 review areas pass. No blockers identified.
