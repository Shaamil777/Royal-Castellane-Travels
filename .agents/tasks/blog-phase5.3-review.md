# Blog Article Details Page (Phase 5.3)

The placeholder `app/blog/[slug]/page.tsx` route was replaced with a full editorial article page covering the article header, featured image, content block renderer, related articles section, and a CTA linking to `/contact`. A second commit fixed a prior-review finding: `generateMetadata` now returns `{}` for unknown/draft slugs, and the `InnerHero` receives `defaultHeroImage` rather than the article's featured image, eliminating a duplicate banner+lede render. `npx tsc --noEmit` (0 errors) and `npm run build` (28 pages, 6 blog slugs SSG, 0 errors) passed as recorded in the commit messages.

**Watch for:** The featured lede image uses `loading="lazy"`, causing a likely LCP penalty since it sits immediately below the hero banner on most viewports. The related-articles fallback threshold is off by one — articles with exactly two same-category peers will show only two related cards instead of three.

**Verdict**: NEEDS_CHANGES

---

## High-level view

The route awaits `params` as `Promise<{ slug: string }>` in both `generateMetadata` and the page component, matching Next.js 15/16 convention. `generateStaticParams` returns only published slugs; `getPostBySlug` filters to published posts, so draft articles cannot be resolved at render time. The fixed `generateMetadata` returns `{}` on a miss, suppressing any indexable title on a 404 page.

The content block renderer covers all four discriminated union members (`paragraph`, `heading`, `image`, `list`) with correct semantic HTML. The related-articles logic prefers same-category posts and excludes the current slug, but only supplements with cross-category posts when the same-category pool has fewer than two items — an article with exactly two same-category peers will display only two cards rather than three.

The `InnerHero` is used unmodified, receiving `defaultHeroImage` as the banner photograph. The article's featured image renders separately as a lede with `aspect-ratio: 3/2`, `object-fit: cover`, and an inline `objectPosition` derived from the content model's focal point. The lede uses `loading="lazy"`, which on most viewports means the browser defers fetching an image that is immediately below the fold.

CSS was appended at line 4374 of `agency-brand.css` with no existing lines touched, using scoped custom properties, `clamp()` responsive sizing, and a `prefers-reduced-motion` block covering both the reveal animation and button transitions.

---

<details>
<summary>Issues (2)</summary>

1. **Featured-image lazy-load penalty** — The lede image (`rc-article__featured-image`) uses `loading="lazy"` and `decoding="async"`. The hero banner is roughly one screen tall; on most desktop viewports the lede image is visible on first scroll, meaning the browser will not begin fetching it until the user scrolls — introducing a measurable LCP delay. Change to `loading="eager"` (or remove the attribute) and add `fetchPriority="high"` to match the treatment `InnerHero` gives its own photograph. Confirmed: `loading="lazy"` present in diff.

2. **Related-articles fill threshold off by one** — The supplement condition is `if (related.length < 2)`, so cross-category articles are only added when same-category yielded 0 or 1 results. An article with exactly two same-category peers will show two related cards, not three. The condition should be `< 3`. Confirmed: `if (related.length < 2)` in the diff.

</details>

---

<details>
<summary>Details</summary>

## Featured-image loading priority

The lede image sits immediately after the article header metadata row, which is below the `InnerHero` banner. On a typical desktop viewport the banner fills the screen, so the lede is the first thing visible after one short scroll — well within the browser's LCP candidate window. `loading="lazy"` instructs the browser to defer the fetch until the element is near the viewport threshold, which on a fresh page load means it will not start until after the hero has painted. The `InnerHero` component correctly uses `fetchPriority="high"` for its photograph; the same treatment should apply here: remove `loading="lazy"` and add `fetchPriority="high"`.

## Related-articles fill logic

The intent is to surface up to three related articles, supplementing from other categories when the same category is thin. The current code:

```ts
let related = sameCategory.slice(0, 3);
if (related.length < 2) {
  related = [...related, ...otherCategory].slice(0, 3);
}
```

With the current 6-article dataset, most categories have only one other post, so this mostly works. But the threshold `< 2` means any category with two or more same-category peers will never be supplemented, capping the section at two cards when three were intended. Changing the condition to `< 3` aligns the behaviour with the stated cap.

</details>

---

<details>
<summary>File map</summary>

| File | Change |
|---|---|
| `app/blog/[slug]/page.tsx` | Full replacement: editorial article layout, content block renderer, related articles, CTA |
| `public/assets/css/agency-brand.css` | 360 lines appended: `rc-article-*` block with scoped custom properties, responsive typography, reduced-motion |

Full diff: `git diff HEAD~2 HEAD`

</details>
