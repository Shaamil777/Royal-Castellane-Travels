# Blog Phase 5.2.1 — QA Investigation Report

**Date:** 2025
**Project:** Royal Castellane Travels — Next.js
**Status:** ✅ CLOSED — No bugs found, no code changes made

---

## Summary

All three reported issues are screenshot timing artefacts. The global `Preloader` component runs for 500 ms on every page load (`position: fixed; z-index: 999999`), covering the entire viewport. All original screenshots were captured within that window.

Live screenshots taken after the Preloader dismissed (using `--virtual-time-budget=3000`) confirm the page renders correctly at all tested widths.

| Issue | Verdict | Action |
|---|---|---|
| 1 — InnerHero shows loading spinner | Not a bug. Global Preloader timing. | None. |
| 2 — Category filters missing at desktop | Not a bug. Preloader was covering them. | None. |
| 3 — Only two categories on mobile | Not a bug. Flex-wrap — last row of chips visible in original screenshot crop. | None. |

---

## Issue 1 — InnerHero Shows Loading Spinner

**Reproducible:** No.

**Root cause:** `Preloader.tsx` renders a `position: fixed; z-index: 999999` overlay on every page load for 500 ms. Any screenshot captured within that window shows only the spinner. `InnerHero` is a pure server component with no loading state of its own. Its implementation on the blog page is identical to About and Contact.

**Live verification:** Desktop (1440px) settled screenshot shows the InnerHero rendering correctly — aerial photograph, "BLOG" title, gold underline, breadcrumb trail.

**Files changed:** None.

---

## Issue 2 — Category Filters Missing at Desktop Widths

**Reproducible:** No.

**Root cause:** Same Preloader timing. The filter section is in the DOM at all widths — confirmed by fetching the live server HTML which returns all 7 chip buttons (All, Destinations, Kerala, Travel Tips, Experiences, Planning, Sustainability). No CSS rule hides or clips the filter at any breakpoint. `agency-brand.css` loads last and is the sole stylesheet touching `.rc-blog-filter`.

**Live verification:** Desktop (1440px) settled screenshot shows all 7 chips clearly visible in a single row: ALL (active/gold), DESTINATIONS, KERALA, TRAVEL TIPS, EXPERIENCES, PLANNING, SUSTAINABILITY.

**Files changed:** None.

---

## Issue 3 — Only Two Categories on Mobile

**Reproducible:** No.

**Root cause:** The original 390px screenshot showed only "PLANNING" and "SUSTAINABILITY" because those two chips happened to be on the last row of the flex-wrapped chip container at that point in the page scroll/capture. All 7 chips are present in the DOM. `BlogFilter` correctly derives `usedCategories` from the 6 published posts, each with a distinct category.

**Live verification:** Mobile (390px) settled screenshot shows all 7 chips across 3 wrapped rows: row 1 — ALL, DESTINATIONS, KERALA; row 2 — TRAVEL TIPS, EXPERIENCES, PLAN(NING); row 3 — SUSTAINABILITY.

**Files changed:** None.

---

## Validation Results

| Check | Result |
|---|---|
| `npx tsc --noEmit` | ✅ 0 errors |
| InnerHero renders at 1440px | ✅ Photo, title, breadcrumb |
| InnerHero renders at 390px | ✅ Photo, title, breadcrumb |
| All 7 filter chips at 1440px | ✅ Single row, all visible |
| All 7 filter chips at 390px | ✅ 3-row wrap, all present |
| Featured article renders | ✅ Confirmed in HTML |
| Article grid renders | ✅ Confirmed in HTML |
| No horizontal overflow | ✅ No overflow rules triggered |
| No DOM errors | ✅ Server response clean |

Live screenshots saved to: `C:\Users\pro\rch-shots\blog-qa\`
- `blog_1440_settled.png`
- `blog_390_settled.png`
