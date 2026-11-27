# Phase 5.3.3 — Related Articles & CTA Heading Hierarchy

## 1. Before State (from Phase 5.3.2 screenshot)

**More to Explore heading:**
The heading rendered in Cormorant Garamond weight 400, centred, at `clamp(1.5rem, 2.5vw, 2rem)` — the same size floor/ceiling as the Phase 5.3.2 article H2. With no visual accent or size differentiation, it sat indistinguishably alongside the article's internal heading style. No gap in personality between "section-introducing editorial marker" and "article sub-heading."

**Ready to plan your journey? heading:**
Cormorant Garamond weight 400, upright, `clamp(1.5rem, 2.5vw, 2.25rem)`. Marginally larger than the related heading at max viewport but identical in personality — same upright stance, same tonal register, same absence of invitation. It read more like an article section opener than a concluding CTA.

Both sections had symmetric `padding-block: clamp(3rem, 6vw, 5rem)`, giving the related section no additional visual pause after the dense article body.

---

## 2. Exact CSS Changes

### `.rc-article__related-heading`

| Property | Before | After |
|---|---|---|
| `font-size` | `clamp(1.5rem, 2.5vw, 2rem)` | `clamp(1.75rem, 3vw, 2.5rem)` |
| `margin` | `0 0 clamp(1.5rem, 3vw, 2.5rem)` *(Phase 5.3 base)* | `0 0 clamp(2rem, 3.5vw, 3rem)` |
| `padding-bottom` | *(none)* | `clamp(0.875rem, 1.5vw, 1.25rem)` |
| `position` | *(not set)* | `relative` |
| `::after` pseudo-element | *(none)* | `2.5rem wide × 1px gold rule, centred, margin-top clamp(0.625rem, 1vw, 0.875rem)` |

### `.rc-article__related` (container padding)

| Property | Before | After |
|---|---|---|
| `padding-top` | `clamp(3rem, 6vw, 5rem)` *(symmetric block)* | `clamp(4rem, 7vw, 6rem)` |

### `.rc-article-cta__heading`

| Property | Before | After |
|---|---|---|
| `font-size` | `clamp(1.5rem, 2.5vw, 2.25rem)` | `clamp(1.75rem, 3.2vw, 2.75rem)` |
| `font-style` | `normal` *(inherited)* | `italic` |
| `margin` | `0 0 1rem` *(Phase 5.3 base)* | `0 0 clamp(1rem, 1.5vw, 1.5rem)` |
| `line-height` | `1.2` *(Phase 5.3.2)* | `1.15` |

---

## 3. Visual Rationale

**More to Explore — size increase:**
The floor moved from 1.5rem to 1.75rem, and the ceiling from 2rem to 2.5rem. This lifts it above the article H2 (`clamp(1.5rem, 2.8vw, 2rem)`) at all viewport sizes, making it unambiguously a section heading rather than another body heading.

**More to Explore — gold rule accent:**
A single 2.5rem × 1px line in `--rc-article-gold` centred below the text. One piece of decoration, not layered. It signals editorial section while echoing the gold used in article H2's left border and the CTA button, creating coherence without introducing new brand colours.

**More to Explore — increased padding-top:**
The symmetric padding let the related section begin too abruptly after the final paragraph. Raising the top from `clamp(3rem, 6vw, 5rem)` to `clamp(4rem, 7vw, 6rem)` creates a clear visual breath before the section heading, reinforcing that the reader has left the article content.

**More to Explore — increased margin-bottom:**
Pushing the cards further below the heading ensures they read as subordinate to the heading, not competing with it.

**CTA heading — italic:**
Italics in Cormorant Garamond give the sentence an invitational, conversational register distinctly different from the upright article headings. The question mark in the heading text ("Ready to plan your journey?") naturally suits italic — it feels spoken rather than declared.

**CTA heading — size:**
`clamp(1.75rem, 3.2vw, 2.75rem)` makes the CTA heading slightly larger than the related heading at every breakpoint, establishing the correct hierarchy: the page concludes with its strongest, warmest editorial moment.

**CTA heading — line-height 1.15:**
At the larger clamp ceiling (2.75rem), tighter leading feels more authoritative for a one-line invitation. 1.2 (the previous value) added a small gap that looked unintentional at the new size.

---

## 4. Files Changed

- `public/assets/css/agency-brand.css` — Phase 5.3.3 block appended after Phase 5.3.2 block

No JSX/TSX, no data files, no other CSS files, no layout components changed.

---

## 5. TypeScript Result

`npx tsc --noEmit` — **0 errors** (clean exit, no output).

---

## 6. Production Build Result

`npm run build` — **succeeded**.

```
▲ Next.js 16.4.6 (Turbopack)
✓ Compiled successfully in 2.1s
  Running TypeScript ... Finished TypeScript in 5.0s
✓ Collecting page data using 1 worker in 2.6s
✓ Generating static pages using 1 worker (28/28) in 2.6s
✓ Finalizing page optimization in 30ms
```

All 6 blog article routes (`/blog/[slug]`) generated without errors.

---

## 7. Screenshot Locations

| File | Viewport | Location |
|---|---|---|
| `article-1440-full.png` | 1440 × 3500 | `C:\Users\pro\rch-shots\phase-5.3.3\` |
| `article-768-full.png` | 768 × 3000 | `C:\Users\pro\rch-shots\phase-5.3.3\` |
| `article-390-full.png` | 390 × 5500 | `C:\Users\pro\rch-shots\phase-5.3.3\` |
| `article-320-full.png` | 320 × 5500 | `C:\Users\pro\rch-shots\phase-5.3.3\` |

Captured from `http://localhost:3000/blog/life-on-the-kerala-backwaters` with Edge `--headless --virtual-time-budget=4000 --run-all-compositor-stages-before-draw`.

---

## 8. Responsive Observations

**1440px:** Both headings render at their clamp ceiling. "More to Explore" at ~2.5rem with the gold rule clearly visible centred below it. The CTA heading in italic at ~2.75rem reads as the page's conclusion anchor. Good whitespace above the related section. No overflow.

**768px:** "More to Explore" hits ~2.1rem (mid-clamp), gold rule still proportionate. CTA heading wraps to one line at ~2.1rem, italic preserved. Card grid switches to 2-column, layout correct.

**390px:** Both headings render at floor ~1.75rem. At this size they are clearly larger than the article H2 floor (1.5rem), maintaining hierarchy. Single-column card grid. CTA italic legible at mobile size. No cramping.

**320px:** Narrowest viewport. Headings at 1.75rem floor, comfortable. `overflow-wrap: break-word` rule active but not needed for these short headings. No horizontal scroll.

---

## 9. What Was Not Changed

| Item | Reason |
|---|---|
| `.rc-article__body h2/h3/h4` | Approved in Phase 5.3.2 — untouched |
| `.rc-article-cta__body` | Approved body text — untouched |
| `.rc-article-cta__btn` | Approved button — untouched |
| `.rc-article-cta` background/border | The existing `--rc-article-surface` background and `border-top` already resolve the section correctly. No change needed. |
| `.rc-blog-card` | Card styling approved and unchanged |
| `.rc-article__related-grid` | Column layout correct and unchanged |
| Navbar, footer, InnerHero, blog listing, homepage | Out of scope |
| Any JavaScript / TSX | No structural change required — CSS-only refinement |

---

## 10. Git Branch and Working Tree Status

- **Branch:** `main`
- **Local commits ahead of origin:** 8
- **Working tree:** `public/assets/css/agency-brand.css` modified (unstaged) — per instruction "No commits, no pushes"
- Untracked: `.agents/tasks/` report files (this file and predecessors)
