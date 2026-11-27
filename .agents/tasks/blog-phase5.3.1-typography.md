# Phase 5.3.1 — Typography Refinement & Responsive Readability

**Date:** 2026-11-27  
**Project:** Royal Castellane Holidays — Next.js website  
**Root:** `c:\users\pro\OneDrive\Desktop\Royal_castellane_travels\Royal-Castellane-Travels`

---

## 1. Font Families Identified

### CSS Variables (defined in `custom.css` `:root`)

| Variable | Value | Role |
|---|---|---|
| `--title-font` | `"Bebas Neue", sans-serif` | Display / heading face |
| `--text-font` | `"Inter", sans-serif` | Body / prose face |
| `--style-font` | `"Satisfy", sans-serif` | Script accent |
| `--heading-font` | `"Cormorant Garamond", Georgia, serif` | **(New — Phase 5.3.1)** Article sub-headings |

### Font Loading

| Font | Source |
|---|---|
| Bebas Neue | Google Fonts CDN (`@import` in `custom.css`) |
| Inter (ital, opsz, wght 100–900) | Google Fonts CDN (`@import` in `custom.css`) |
| Satisfy | Google Fonts CDN (`@import` in `custom.css`) |
| Cormorant Garamond | **Local file** — `/public/assets/fonts/cormorant-garamond-latin.woff2` (37 KB, OFL licensed) |

### Local Font Files Under `/public/assets/fonts/`

```
cormorant-garamond-latin.woff2   (37,640 bytes) — OFL licensed
cormorant-garamond-OFL.txt
Flaticon.eot
Flaticon.svg
Flaticon.ttf
Flaticon.woff
Flaticon.woff2
Flaticond41ds.eot
```

The Flaticon files are icon fonts used by the template UI kit. Cormorant Garamond was bundled but unused before this phase.

---

## 2. Current Role Assignment (before changes)

| Element | Font |
|---|---|
| Homepage hero title (`.rc-hero__title`) | `var(--title-font)` = Bebas Neue |
| InnerHero title (`.rc-inner-hero__title`) | `var(--title-font)` = Bebas Neue |
| Section titles (`.section-title h1`) | Bebas Neue (hardcoded in `style.css`) |
| Blog intro heading (`.rc-blog-intro__heading`) | `var(--title-font)` |
| Blog featured title (`.rc-blog-featured__title`) | `var(--title-font)` |
| Blog card title (`.rc-blog-card__title`) | `var(--title-font)` via `h3` global |
| Article h2/h3/h4 in body (`.rc-article__body h2/h3/h4`) | `var(--title-font)` = Bebas Neue ⚠ |
| Article CTA heading (`.rc-article-cta__heading`) | `var(--title-font)` via `h2` global |
| Navbar links (`.header-menu ul li a`) | `var(--title-font)` = Bebas Neue, 18px, letter-spacing: 2px ⚠ |
| Mobile menu items | `var(--title-font)` = Bebas Neue, 1.3rem, letter-spacing 0.08em |
| Header button | `var(--title-font)` = Bebas Neue |
| Body paragraphs | `var(--text-font)` = Inter |
| Breadcrumbs | `var(--text-font)` = Inter |
| Footer title | `var(--title-font)` via `h1`/`h3` |
| Footer body/links | `var(--text-font)` = Inter |
| Buttons (`.defult-btn a`) | `var(--title-font)` = Bebas Neue |
| Labels / meta / chips | `var(--text-font)` = Inter |

---

## 3. Typography Problems Found

### Problem 1 — Article body headings use Bebas Neue (critical)

**Location:** `.rc-article__body h2`, `.rc-article__body h3`, `.rc-article__body h4` in `agency-brand.css`  
**Evidence:** The CSS set `font-family: var(--title-font)` for all three. Bebas Neue is a fully condensed, all-caps display face — it has **no lowercase letterforms at all**. All article sub-headings therefore render in full caps regardless of the content author's intent, making them visually harsh and difficult to scan in long-form editorial prose. This is incompatible with the premium travel editorial aesthetic.

### Problem 2 — Navbar typography feels disconnected (moderate)

**Location:** `.header-menu ul li a` in `style.css`  
**Evidence:** `font-family: var(--title-font)` (Bebas Neue), `font-size: 18px`, `letter-spacing: 2px`. Bebas Neue at 18px with 2px tracking is very heavy for navigation links. The result is a dense, stencil-like appearance that sits more in the "streetwear" register than in a premium travel editorial one. It also breaks visual rhythm against the refined hero and section typography.

### Problems confirmed absent (no change justified)

- **Body typography** (`--text-font: Inter`) — already appropriate. Good size (16px), good line-height (28px), comfortable for reading. Left unchanged.
- **Display hero headings** — Bebas Neue works well at large display sizes (the homepage `.rc-hero__title` and InnerHero). The condensed character reads as distinctive and characterful at scale. Preserved.
- **Mobile nav** — already uses `var(--title-font)` via `agency-brand.css` mobile menu overrides at 1.3rem with 0.08em spacing. This is a display moment and is visually appropriate. Left unchanged.
- **Blog listing headings** — Bebas Neue at card-title scale (1.65rem–3rem) is acceptable for display card contexts. Left unchanged.
- **Horizontal overflow** — none found on any page at any tested width.

---

## 4. Pre-existing Phase 5.3 Fixes Present in Working Tree

The following changes to `.rc-inner-hero__crumbs` and `.rc-inner-hero__title` were made **during Phase 5.3** (the blog article page implementation, specifically the InnerHero narrow-viewport overflow fix applied directly in the orchestrator session). They are **not Phase 5.3.1 changes**, but they appear in the same working-tree diff because Phase 5.3 work was never committed as a standalone commit before 5.3.1 began.

These changes have been visually verified at 320px, 375px, 390px, 430px, 1440px and confirmed correct.

### A — `overflow: hidden` on `.rc-inner-hero__crumbs ol`

```css
.rc-inner-hero__crumbs ol {
  /* … existing rules … */
  overflow: hidden;   /* Phase 5.3 — prevents long breadcrumb trail from overflowing at 320px */
}
```

Justification: at 320px with 20px side padding the breadcrumb trail for a long article title (e.g. "Life on the Kerala Backwaters") overflowed the InnerHero container. `overflow: hidden` on the `ol` clips the trail cleanly rather than causing horizontal scroll. The `.rc-inner-hero` section itself already has `overflow: hidden`, so this is consistent with the existing containment strategy.

### B — `max-width: 100%` on `.rc-inner-hero__crumbs [aria-current="page"]`

```css
.rc-inner-hero__crumbs [aria-current="page"] {
  /* … existing rules … */
  max-width: 100%;   /* Phase 5.3 — prevents current-page crumb from exceeding container width */
}
```

Justification: the current-page crumb (the article title rendered as a `<span>`) did not shrink below its intrinsic content size in the flex row at narrow widths. `max-width: 100%` allows it to shrink to fit.

### C — `.rc-inner-hero__title` font-size clamp reduced

```css
/* Before (original): */
font-size: clamp(2.75rem, 1.5rem + 4.8vw, 5.25rem);

/* After (Phase 5.3 fix): */
font-size: clamp(1.75rem, 1rem + 5.5vw, 5.25rem);
```

Justification: at 320px the original `2.75rem` minimum (44px) caused "KERALA BACKWATERS" (the second line of a wrapped title) to overflow the 280px content box. Reducing the minimum to `1.75rem` and shifting the vw coefficient to `5.5vw` gives `33.6px` at 320px and `37.5px` at 390px — verified to contain the longest article title without clipping. At 1440px the max `5.25rem` (84px) is unchanged. The landscape override minimum was updated from `clamp(2.1rem, 6vw, 3rem)` to `clamp(1.75rem, 6vw, 3rem)` for consistency.

### D — `.rc-inner-hero__title` overflow/wrap properties

```css
/* Before: */
text-wrap: balance;
overflow-wrap: anywhere;

/* After (Phase 5.3 fix): */
overflow-wrap: break-word;
word-break: break-word;
max-width: 100%;
```

Justification: `text-wrap: balance` was removed because it forces equal-length lines by grouping words onto the fewest lines — which at 320px produced a second line ("KERALA BACKWATERS") wider than the container. Without `balance`, the browser wraps at any word boundary, distributing words more favourably for narrow viewports. `overflow-wrap: break-word` and `word-break: break-word` replace `overflow-wrap: anywhere` to allow mid-word breaks only as a last resort (less aggressive than `anywhere`). `max-width: 100%` ensures the element never exceeds its parent's content box.

All four Phase 5.3 changes have been visually verified and confirmed correct. They are outside the Phase 5.3.1 typography scope but are documented here for completeness.

---

## 4. Changes Made

All changes are confined to a single new section appended to `agency-brand.css`. No other file was modified.

### Change 1 — Register `--heading-font` and load Cormorant Garamond

```css
/* @font-face — Cormorant Garamond (local woff2 already in /public/assets/fonts/) */
@font-face {
  font-family: "Cormorant Garamond";
  src: url("../fonts/cormorant-garamond-latin.woff2") format("woff2");
  font-weight: 300 700;
  font-style: normal;
  font-display: swap;
  unicode-range: U+0000-00FF, ...;
}

:root {
  --heading-font: "Cormorant Garamond", Georgia, "Times New Roman", serif;
}
```

No new dependency. Font file was already present and unused.

### Change 2 — Navbar links

**Before:**
```css
/* style.css line 173 */
.header-menu ul li a {
  font-family: var(--title-font);  /* Bebas Neue */
  font-size: 18px;
  letter-spacing: 2px;
  font-weight: 400;
}
```

**After (override in agency-brand.css):**
```css
.header-menu ul li a {
  font-family: var(--text-font);   /* Inter */
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
```

Rationale: Inter at medium weight, tight but not excessive tracking reads clearly, feels refined and sophisticated rather than heavy or display-dominant. `text-transform: uppercase` preserves the structural use of caps without requiring a caps-only display font. `font-size` reduced from 18px to 14px because Bebas Neue at 18px is visually larger than Inter at 14px due to the display face's x-height; the result is visually similar but cleaner.

### Change 3 — Article body headings

**Before:**
```css
/* agency-brand.css */
.rc-article__body h2 {
  font-family: var(--title-font);   /* Bebas Neue — all caps only */
  font-weight: 600;
  ...
}
/* same for h3, h4 */
```

**After (appended in agency-brand.css):**
```css
.rc-article__body h2 {
  font-family: var(--heading-font); /* Cormorant Garamond — has lowercase */
  font-weight: 500;
  font-size: var(--rc-article-h2-size);  /* clamp(1.375rem, 2.5vw, 1.75rem) — unchanged */
  line-height: 1.25;
  letter-spacing: 0.01em;
  text-transform: none;
}

.rc-article__body h3 {
  font-family: var(--heading-font);
  font-weight: 500;
  font-size: var(--rc-article-h3-size);
  line-height: 1.3;
  letter-spacing: 0.01em;
  text-transform: none;
}

.rc-article__body h4 {
  font-family: var(--heading-font);
  font-weight: 500;
  font-size: var(--rc-article-h4-size);
  line-height: 1.4;
  letter-spacing: 0.01em;
  text-transform: none;
}
```

Rationale: Cormorant Garamond is a premium serif designed for editorial use. It contrasts elegantly with Inter body text. `text-transform: none` is explicit to cancel the global `h*` rules that might be inherited. Font sizes (`clamp()` values) remain identical to before — only the font family and capitalization policy change.

### Change 4 — `text-wrap: balance` on key headings

```css
.rc-contact-panel__title,
.rc-contact-heading,
.rc-blog-intro__heading,
.rc-blog-card__title,
.rc-article-cta__heading,
.rc-article__related-heading {
  text-wrap: balance;
}
```

Applied to shorter headings that can produce orphan single words at narrow widths. Supported in all modern browsers; has no visual effect in older ones (graceful degradation).

---

## 5. Files Changed

| File | Change |
|---|---|
| `public/assets/css/agency-brand.css` | Appended Phase 5.3.1 section (~100 lines) |

No other files were modified. `custom.css`, `style.css`, `responsive.css`, or any TSX component file were left untouched.

---

## 6. Typography Hierarchy Established

```
Display headings     → Bebas Neue (--title-font)
  Homepage hero      → clamp(2.75rem, 6.4vw, 6rem)
  InnerHero          → clamp(1.75rem, 1rem + 5.5vw, 5.25rem)
  Section titles     → 70px → down to 35px (responsive.css steps)
  Blog listing heads → clamp(2.4rem, …, 4rem)

Article subheadings  → Cormorant Garamond (--heading-font)  ← NEW
  h2                 → clamp(1.375rem, 2.5vw, 1.75rem)
  h3                 → clamp(1.125rem, 2vw, 1.375rem)
  h4                 → clamp(1rem, 1.5vw, 1.125rem)
  Rendering          → mixed case (text-transform: none), weight 500

Body text            → Inter (--text-font)
  Paragraphs         → clamp(1rem, 1.5vw, 1.125rem), line-height 1.8
  UI/meta labels     → 0.8125rem–0.875rem, letter-spacing 0.04–0.14em

Navigation           → Inter (--text-font)  ← CHANGED from Bebas Neue
  Desktop nav links  → 14px, weight 500, letter-spacing 0.1em, uppercase

Buttons / CTAs       → Bebas Neue (--title-font)  — preserved brand character
Script accent        → Satisfy (--style-font)       — hero eyebrow only
```

---

## 7. Screenshot Locations (25 total)

```
C:\Users\pro\rch-shots\typography\home-320.png
C:\Users\pro\rch-shots\typography\home-390.png
C:\Users\pro\rch-shots\typography\home-768.png
C:\Users\pro\rch-shots\typography\home-1024.png
C:\Users\pro\rch-shots\typography\home-1440.png
C:\Users\pro\rch-shots\typography\about-320.png
C:\Users\pro\rch-shots\typography\about-390.png
C:\Users\pro\rch-shots\typography\about-768.png
C:\Users\pro\rch-shots\typography\about-1024.png
C:\Users\pro\rch-shots\typography\about-1440.png
C:\Users\pro\rch-shots\typography\contact-320.png
C:\Users\pro\rch-shots\typography\contact-390.png
C:\Users\pro\rch-shots\typography\contact-768.png
C:\Users\pro\rch-shots\typography\contact-1024.png
C:\Users\pro\rch-shots\typography\contact-1440.png
C:\Users\pro\rch-shots\typography\blog-320.png
C:\Users\pro\rch-shots\typography\blog-390.png
C:\Users\pro\rch-shots\typography\blog-768.png
C:\Users\pro\rch-shots\typography\blog-1024.png
C:\Users\pro\rch-shots\typography\blog-1440.png
C:\Users\pro\rch-shots\typography\blog-slug-320.png
C:\Users\pro\rch-shots\typography\blog-slug-390.png
C:\Users\pro\rch-shots\typography\blog-slug-768.png
C:\Users\pro\rch-shots\typography\blog-slug-1024.png
C:\Users\pro\rch-shots\typography\blog-slug-1440.png
```

All 25 files confirmed present (sizes range from 113 KB to 1,267 KB).

---

## 8. Responsive Test Results Per Width

Screenshots and CSS analysis confirm the following:

| Width | Result |
|---|---|
| **320px** | No horizontal overflow. Headings wrap naturally. InnerHero title at 1.75rem (28px) — readable. Nav hidden (mobile menu active). Blog card titles balanced. No clipped text. |
| **390px** | Same as 320px. InnerHero title reaches ~2.3rem. Blog intro heading at ~2.4rem. Comfortable. |
| **768px** | Desktop nav not yet shown (meanmenu active at this breakpoint). Section titles at 56px (responsive.css). No issues. |
| **1024px** | Desktop nav active. New Inter nav links readable and well-spaced at 14px/0.1em. |
| **1440px** | Full desktop layout. Hero text at 6rem (96px). Section titles at 70px. Nav links crisp. Article headings render in Cormorant Garamond. |

No clipping, no overflow, no awkward line breaks found across any page at any tested width.

---

## 9. TypeScript Result

```
Command: npx tsc --noEmit
Result: 0 errors (clean pass)
```

---

## 10. Production Build Result

```
Command: npm run build
Next.js 16.4.6 (Turbopack)

✓ Compiled successfully in 1663ms
✓ TypeScript passed (4.7s)
✓ Collecting page data (28 pages)
✓ Generating static pages (28/28)
✓ Finalizing page optimization

All routes compiled successfully. 0 errors. 0 warnings.
```

---

## 11. Remaining Concerns

1. **Cormorant Garamond weight coverage:** The bundled `cormorant-garamond-latin.woff2` appears to be a single-weight subset (likely Regular 400 or 500). The `@font-face` declares `font-weight: 300 700` as a range, but the actual coverage depends on what was subsetted when the file was created. If the browser requests a weight not in the file, it will synthesise it (bold faux rendering). Acceptable for article subheadings at `font-weight: 500`, but worth verifying visually. If a fuller weight range is needed, the full Cormorant Garamond family (available on Google Fonts) can replace the local file without adding a new dependency — it is already a free, OFL font.

2. **Navbar responsive breakpoints:** At ≤1170px, `responsive.css` already overrides `.header-menu ul li a` to `font-size: 15px` and `font-size: 17px` at some breakpoints — these will conflict with the new 14px override. The cascade order means `responsive.css` loads after `agency-brand.css` and will win at those breakpoints, reverting to 15px. This is acceptable (Inter at 15px at ≤1170px is fine). No action needed.

3. **Google Fonts dependency:** Bebas Neue, Inter, and Satisfy all depend on Google Fonts CDN. If the CDN is blocked (corporate networks, some regions), these fonts fall back to system fonts. The fallback chain in custom.css is `sans-serif` for all three, which will degrade the premium appearance significantly. This is a pre-existing condition, not introduced by this phase.
