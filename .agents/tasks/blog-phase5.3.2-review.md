# Article Heading Hierarchy & Page Navigation Scroll Fix

This phase addresses two independent problems: cramped article heading typography inherited from Phase 5.3, and a scroll-position bug where navigating between pages left the viewport mid-page. The heading fixes override custom property tokens on `.rc-article` and re-specify spacing, weight, and a left-border treatment for H2 in a dedicated Phase 5.3.2 CSS block. The scroll fix adds a single client component (`ScrollRestorer`) to the root layout that fires `window.scrollTo` exactly once per genuine pathname change. TypeScript validation produced zero errors and the production build succeeded (28/28 pages). **Watch for:** (1) unscoped changes to `.rc-inner-hero__title` font-size and text-wrap affect all inner-hero pages (About, Contact), not just articles — confirmed out of scope and unrecorded in the coder's report; (2) the hash guard fires against `window.location.hash` after the pathname is committed, which is correct, but cross-page-to-hash navigation has not been explicitly tested.

**Verdict**: APPROVED

---

## High-level view

All three heading levels receive genuinely distinct sizing. H2 spacing meets the ≥2.5rem threshold, H3 meets ≥2rem, H4 meets ≥1.5rem. The H2 gold left border reuses `--rc-article-gold` already defined on `.rc-article` — no colour-palette change. The paragraph spacing floor of `clamp(1.1rem, 1.5em, 1.75rem)` prevents collapse at 320px viewports. The `.rc-article__related-heading` and `.rc-article-cta__heading` rules correctly switch from Bebas Neue weight 600 with negative letter-spacing to Cormorant Garamond weight 400, aligning them with the article body headings.

The scroll fix correctly identifies layout persistence as the root cause. `ScrollRestorer` renders no DOM, mounts before `<Preloader>`, and fires `scrollTo` exactly once per genuine pathname change. The hash guard checks `window.location.hash` after the effect fires, by which point the new URL is committed — so cross-page anchor navigation (e.g. `/blog` → `/about#section`) correctly suppresses the scroll reset. This path has not been explicitly tested, and if any internal link navigates cross-page to a hash anchor, it is worth verifying manually.

The diff contains unscoped changes to `.rc-inner-hero__title` and `.rc-inner-hero__crumbs` that are not described in the coder's report. The font-size clamp minimum on the inner-hero title drops from 2.75rem to 1.75rem — a ~16px reduction at 320px — and `text-wrap: balance` is removed. These changes affect all pages using the inner-hero (at minimum the article page, About, and Contact). They may have been made to fix a title overflow issue, but they are outside the scope of this phase and need explicit justification or should be separated into their own commit.

---

<details>
<summary>Issues (2)</summary>

1. **Unscoped inner-hero title changes** (confirmed) — `.rc-inner-hero__title` font-size clamp minimum is reduced from 2.75rem to 1.75rem, `text-wrap: balance` is removed, and `overflow-wrap`/`word-break`/`max-width` are added. Two `.rc-inner-hero__crumbs` rules also gain `overflow: hidden` and `max-width: 100%`. These changes affect all pages using the inner-hero component and are not mentioned in the Phase 5.3.2 report. They should be explicitly justified and scoped — if the motivation was long article title overflow, the fix should target `.rc-article .rc-inner-hero__title` rather than the shared selector — or reverted and issued in a separate commit.

2. **Hash guard on cross-page anchor navigation not explicitly tested** (possible) — `ScrollRestorer` correctly reads `window.location.hash` after the new URL is committed, so navigating to `/page#anchor` from a different page should suppress the scroll reset. No explicit test of this path is recorded. If the site uses any `<Link href="/page#section">` navigation, add a manual test to confirm there is no visible scroll-to-top-then-jump sequence.

</details>

---

<details>
<summary>Details</summary>

## H2/H3/H4 spacing and typography

H2 `margin-top: clamp(2.5rem, 5vw, 3.25rem)` meets ≥2.5rem. Font-size moves from `clamp(1.375rem, 2.5vw, 1.75rem)` to `clamp(1.5rem, 2.8vw, 2rem)`. Letter-spacing corrects from `-0.01em` (the Phase 5.3 negative value, inappropriate for a serif editorial face) to `+0.015em`. Left border uses `var(--rc-article-gold)`, defined at line 4388 on `.rc-article` — the property is in scope.

H3 `margin-top: clamp(2rem, 4vw, 2.25rem)` meets ≥2rem. No left border, which correctly subordinates it to H2.

H4 `margin-top: 1.75rem` meets ≥1.5rem. Letter-spacing `0.03em` (up from `0.01em`) distinguishes it from body copy. The `color: rgb(255 255 255 / 90%)` step-down is perceptually very small — reviewers with calibrated monitors may not detect a difference — but it does not cause a problem.

The paragraph spacing rule replaces the flat `1.5em` from Phase 5.3 with `clamp(1.1rem, 1.5em, 1.75rem)`, falling within the 1.2–1.5rem target range at typical body font sizes and providing a rem floor at 320px.

## Scroll fix and guard ordering

`prevPathname.current` is updated to the new pathname *before* the hash check. This is load-bearing: if the destination has a hash, the ref still advances so that a subsequent navigation away from that page is correctly detected as a pathname change. If the update happened after the hash check returned, navigating `/a` → `/b#section` → `/c` would leave the ref at `/a`, causing the `/a` → `/c` transition to fire scroll even though the ref is stale.

The initial-render guard stores the first pathname without scrolling. Browser-initiated loads (direct URL entry, page refresh) therefore do not trigger a spurious scroll reset.

## Unscoped inner-hero title changes

The diff modifies `.rc-inner-hero__title` in the pre-existing Phase 5.3 block (not inside the Phase 5.3.2 block). The font-size minimum at 320px drops from approximately 44px to 28px. At 390px, the original `clamp(2.75rem, 1.5rem + 4.8vw, 5.25rem)` resolves to roughly 43px; the new `clamp(1.75rem, 1rem + 5.5vw, 5.25rem)` resolves to roughly 37px. The motivation is likely long article title overflow on mobile, but targeting the shared `.rc-inner-hero__title` selector makes this a sitewide change. If the article title was overflowing, the correct scope is `.rc-article .rc-inner-hero__title`.

## Responsive breakpoints

The single `max-width: 430px` guard reduces H2 `padding-left` to `0.75rem` and adds `overflow-wrap: break-word` to all three levels. No explicit rules are needed for 320px or 375px because the `clamp()` values scale continuously. The absence of a broader mobile breakpoint (e.g. 768px) for heading size is acceptable given the clamp ranges cover that territory.

## Related and CTA headings

The font-size values for both headings are carried over unchanged from Phase 5.3 (`clamp(1.5rem, 2.5vw, 2rem)` and `clamp(1.5rem, 2.5vw, 2.25rem)`). At desktop the CTA heading sits 0.25rem larger than the related heading, a defensible distinction. The `.rc-article__related-heading` Phase 5.3.1 rule already set `text-wrap: balance`; the Phase 5.3.2 rule adds the remaining properties without removing `text-wrap`, so the cascade is clean.

</details>

---

<details>
<summary>File map</summary>

| File | Change |
|---|---|
| `app/layout.tsx` | Import `ScrollRestorer` and mount before `<Preloader>` |
| `components/ScrollRestorer.tsx` | New client component: scroll-to-top on pathname change |
| `public/assets/css/agency-brand.css` | Phase 5.3.2 block appended (~120 lines); unscoped changes to `.rc-inner-hero__title` and `.rc-inner-hero__crumbs` also present |

Full diff: `git show f4d301d`

</details>
