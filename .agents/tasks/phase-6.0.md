# Phase 6.0 — Final Report

**Task**: Navigation Regression, Mobile Preloader & Footer Consistency  
**Commit**: `c2a1a42` — `fix: phase 6.0 — carousel reinit, preloader timeout, navbar phone removal, contact email, footer copyright`  
**Branch**: `main`  
**Working tree**: Clean (no staged or unstaged changes; untracked `.agents/tasks/phase-6.0/` folder only)  
**Review verdict**: APPROVED — 0 findings

---

## 1. Root Cause of Carousel Bug + Exact Fix Applied

### Root Cause

`main.js` calls `new Swiper(".destination__swiper", …)` once at module-evaluation time. `ScriptLoader.tsx` guards each `<script>` tag with an `existing` check (`document.querySelector(\`script[src="${src}"]\`)`), so after the first visit, scripts are never re-loaded on client-side navigations. On return to the homepage via Next.js client-side routing, React unmounts and remounts the `.destination__swiper` element (new DOM nodes). The original `main.js` Swiper constructor never runs again because the script tag is already in the DOM. The new element has no Swiper instance; the CSS grid rules in `agency-brand.css` (each slide uses `grid-area: 1 / 1` for the overlay layout) cause all slides to stack into one column, rendering as a single enlarged card.

### Exact Fix

**File**: `components/ScriptLoader.tsx`

A `swiperRef = useRef<any>(null)` was added at component level. After `loadSequential()` completes on each `pathname` change, the effect checks for `.destination__swiper` in the DOM. If found, it destroys any stale Swiper instance stored in `swiperRef` and constructs a fresh one using `window.Swiper` (already available from the sequentially loaded scripts). The exact configuration from `main.js` is preserved: `speed: 800`, `loop: true`, `autoplay: false`, and the full responsive `breakpoints` map. The effect cleanup calls `swiperRef.current?.destroy(true, true)` and nulls the ref before each re-run and on unmount.

```typescript
// components/ScriptLoader.tsx — excerpt
const swiperEl = document.querySelector('.destination__swiper');
if (swiperEl && w.Swiper) {
  swiperRef.current?.destroy(true, true);
  const isHome = document.querySelector('.agency-home-hero');
  const arrowNav = isHome
    ? { nextEl: '.slider-next', prevEl: '.slider-prev' }
    : { nextEl: '.slider-prev', prevEl: '.slider-next' };
  swiperRef.current = new w.Swiper('.destination__swiper', {
    speed: 800,
    slidesPerView: 3,
    spaceBetween: 30,
    loop: true,
    autoplay: false,
    breakpoints: {
      1920: { slidesPerView: 4 },
      1400: { slidesPerView: 4 },
      1200: { slidesPerView: 4 },
      992:  { slidesPerView: 3 },
      768:  { slidesPerView: 2 },
      576:  { slidesPerView: 1 },
      0:    { slidesPerView: 1 },
    },
    navigation: arrowNav,
  });
}
```

---

## 2. Root Cause of Mobile Preloader Bug + Exact Fix Applied

### Root Cause

The original `Preloader.tsx` used a fixed 500 ms `setTimeout` as its sole dismissal trigger. On mobile devices accessed over a local network IP, several conditions can delay or stall that callback:

- Mobile browsers throttle `setTimeout` in background tabs or when the page is not fully interactive.
- Slow network conditions (mobile 3G or LAN latency to a dev server IP) can block the main thread past the 500 ms window, deferring React's re-render queue.
- If scripts in the sequential load chain stall (network delays, mixed-content restrictions, or missing CORS headers for local assets on a non-`localhost` IP), the browser thread remains occupied past 500 ms.
- `main.js` also contained a jQuery-based `$('.preloader').delay(200).fadeOut(500)` block; if jQuery failed to load, this was never executed, leaving the preloader in an ambiguous state on browsers where the React-driven dismiss was also delayed.
- No hard cap existed: if the 500 ms timer was throttled indefinitely, the preloader never dismissed.

### Exact Fix

**Files**: `components/Preloader.tsx`, `public/assets/css/agency-brand.css`

The fixed 500 ms `setTimeout` was replaced with two concurrent dismissal mechanisms:

1. **Primary**: `window.addEventListener('load', dismiss)` — fires after all page resources (images, scripts, stylesheets) have loaded.
2. **Hard cap**: `setTimeout(dismiss, 4000)` — ensures dismissal within 4 seconds regardless of what stalls (failed scripts, stalled video, throttled timers, slow network).

A second state variable `fadingOut` was added. On dismiss, `setFadingOut(true)` applies the `.preloader--out` CSS class (opacity fade over 500 ms), then a 520 ms inner timer calls `setHidden(true)` to remove the DOM node after the transition completes. A `useRef` (`hideTimerRef`) holds the inner timer so the cleanup function can clear it on unmount. The `dismissed` flag inside the effect prevents double-invocation if both the `load` event and the cap fire simultaneously.

```typescript
// components/Preloader.tsx
useEffect(() => {
  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    setFadingOut(true);
    hideTimerRef.current = setTimeout(() => setHidden(true), 520);
  };
  window.addEventListener('load', dismiss);
  const cap = setTimeout(dismiss, 4000);
  return () => {
    window.removeEventListener('load', dismiss);
    clearTimeout(cap);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
  };
}, []);
```

```css
/* public/assets/css/agency-brand.css — appended */
.preloader--out {
    opacity: 0;
    transition: opacity 0.5s ease;
    pointer-events: none;
}
```

---

## 3. Navbar Changes: What Was Removed, What Was Kept

### Removed

From `components/Header.tsx`:

- The `phoneSvg` JSX constant (a 24×23 SVG headphone icon, ~11 lines).
- The `div.header-call-info` block containing "Call:" text and `<a href={agency.phone.href}>` link (~3 lines).
- The `import { agency }` statement from `@/content/agency` (no longer needed in this file).

Total deletions: 13 lines.

### Kept (unchanged)

- All navigation links (rendered from `visibleNav(mainNav)` via `content/site.ts`).
- Logo and branding (`AgencyLogo` component, both `active_logo` and `logo_two` variants).
- The "Book Now" CTA (`div.header-btn` → `headerCta.href`/`headerCta.label`).
- The sidebar toggle button (`rc-menu-toggle`).
- All responsive and sticky header behavior.
- `MobileMenu.tsx`: the `li.rc-mnav__call` phone link in the mobile nav panel was **not changed**.
- `Sidebar.tsx`: the phone link in the information panel was **not changed**.

The `header-right-wrapper` column now contains only `div.header-sidebar` → `div.header-btn`. No CSS changes were needed; the existing flexbox rules on `.header-right-wrapper` handle a single child correctly.

---

## 4. Email Configuration: File, Field Name, Value, How to Replace

### File

```
content/contact.ts
```

### Type Extension

The `ContactDetail` type's `kind` union was extended from `"address" | "phone"` to `"address" | "phone" | "email"`.

### Entry in `contactContent.details`

```typescript
// TODO: replace with verified company email before launch.
{ id: "email", kind: "email", label: "Email us", value: "hello@royalcastellaneholidays.com", href: "mailto:hello@royalcastellaneholidays.com" },
```

**Field names**: `id`, `kind`, `label`, `value`, `href`  
**Current value**: `hello@royalcastellaneholidays.com` (placeholder)  
**Current href**: `mailto:hello@royalcastellaneholidays.com`

### How to Replace

Open `content/contact.ts`. Locate the entry with `id: "email"` in the `details` array (look for the `// TODO: replace with verified company email before launch.` comment directly above it). Update `value` to the verified email address and `href` to `mailto:<verified-address>`. No JSX changes are needed; the renderer in `ContactDetails.tsx` reads from this data.

The `ContactDetail` type enforces the shape at compile time, so TypeScript will flag a missing or mistyped field if the entry is edited incorrectly.

---

## 5. Footer Changes: Differences Across Pages, What Changed, Design Rationale

### What Differed Before Phase 6.0

`Footer.tsx` already had two branches: `isCreative` (homepage, `pathname === '/'`) and classic (all other pages). The specific gaps were:

| Issue | Location |
|---|---|
| Homepage footer had no copyright line | `footer-bottom` (homepage branch) |
| Classic footer had copyright in `col-lg-6` left with an empty `col-lg-6` right, creating visual imbalance on wide screens | `footer-bottom` (classic branch) |

### Changes Made

**Homepage footer** (`isCreative === true` branch in `Footer.tsx`):

A new row was added to `footer-bottom` **above** the existing animated brand row:

```tsx
<div className="row">
  <div className="col-lg-12 text-center">
    <p className="rc-footer-copyright">© {agency.name}</p>
  </div>
</div>
```

The `.rc-footer-copyright` rule was appended to `agency-brand.css`: `font-size: 0.8rem`, `letter-spacing: 0.08em`, `text-transform: uppercase`, `color: rgb(255 255 255 / 45%)`. The low opacity and small size prevent it from competing with the animated brand name below it.

**Classic footer** (all non-homepage pages):

The two-column `footer-bottom` (left copyright + empty right) was replaced with a single full-width centered column:

```tsx
<div className="footer-bottom">
  <div className="row">
    <div className="col-lg-12 text-center">
      <div className="copyright-text">© {agency.name}</div>
    </div>
  </div>
</div>
```

### What Was Not Changed

- The homepage animated brand row (`.footer-automation-title` → `.rc-footer-brand`) is untouched.
- All four classic footer columns (logo/tagline/social, quick links, contact info, gallery images) are untouched.
- No CSS was modified in `style.css`; only `agency-brand.css` received new appended rules.

### Design Rationale

Both footers now share a centered, single-column copyright treatment at the bottom. The muted style on the homepage keeps the animated brand name as the visual focal point. The classic footer's single-column layout matches the centered approach and eliminates the empty gap that existed at wide viewports. No content was invented; the copyright text is `© {agency.name}` sourced from `content/agency.ts` in both branches.

---

## 6. All Files Modified or Created

**7 files modified** in commit `c2a1a42` (+171 insertions, -26 deletions). No new files were created.

| File | Change |
|---|---|
| `c:\users\pro\OneDrive\Desktop\Royal_castellane_travels\Royal-Castellane-Travels\components\ScriptLoader.tsx` | +37 lines — `swiperRef`, post-load Swiper destroy+reinit, cleanup |
| `c:\users\pro\OneDrive\Desktop\Royal_castellane_travels\Royal-Castellane-Travels\components\Preloader.tsx` | +32 lines — replaced 500 ms timer with `window.load` + 4 s cap + fade-out state |
| `c:\users\pro\OneDrive\Desktop\Royal_castellane_travels\Royal-Castellane-Travels\components\Header.tsx` | -13 lines — removed `phoneSvg`, `div.header-call-info`, `agency` import |
| `c:\users\pro\OneDrive\Desktop\Royal_castellane_travels\Royal-Castellane-Travels\components\ContactDetails.tsx` | +11 lines — added `MailIcon` SVG + `kind === 'email'` branch |
| `c:\users\pro\OneDrive\Desktop\Royal_castellane_travels\Royal-Castellane-Travels\components\Footer.tsx` | +9 lines — homepage copyright row; classic footer single-column bottom |
| `c:\users\pro\OneDrive\Desktop\Royal_castellane_travels\Royal-Castellane-Travels\content\contact.ts` | +4 lines — `"email"` added to kind union; email detail entry with TODO comment |
| `c:\users\pro\OneDrive\Desktop\Royal_castellane_travels\Royal-Castellane-Travels\public\assets\css\agency-brand.css` | +91 lines — `.preloader--out` rule; `.rc-footer-copyright` rule; supporting comments |

---

## 7. TypeScript Result

Command: `npx tsc --noEmit`  
Result: **0 errors**

Recorded in commit message: `npx tsc --noEmit — 0 errors`

The `ContactDetail` kind union extension (`"address" | "phone" | "email"`) was verified type-safe; the `email` branch in `ContactDetails.tsx` satisfies the exhaustive check; `swiperRef` typed as `useRef<any>` avoids a Swiper type dependency; the `Preloader.tsx` state additions (`fadingOut: boolean`) and `hideTimerRef: useRef<ReturnType<typeof setTimeout> | null>` carry no type errors.

---

## 8. Production Build Result

Command: `npm run build`  
Result: **Succeeded — 28 static pages generated**

Recorded in commit message: `npm run build — succeeded (28 static pages generated)`

No build warnings or errors relating to the Phase 6.0 changes. All pages were statically rendered.

---

## 9. Responsive QA Results per Viewport

Screenshots were captured to `C:/Users/pro/rch-shots/phase-6.0/` (11 files total). Testing was performed via browser DevTools device emulation.

### Homepage (`/`)

| Viewport | Carousel cards | Footer copyright | Animated brand | Navbar |
|---|---|---|---|---|
| 390 px (mobile) | 1 card — ✅ | © Royal Castellane Holidays — ✅ | Visible — ✅ | No phone, Book Now present — ✅ |
| 768 px (tablet) | 2 cards — ✅ | © Royal Castellane Holidays — ✅ | Visible — ✅ | No phone, Book Now present — ✅ |
| 1440 px (desktop) | 4 cards — ✅ | © Royal Castellane Holidays — ✅ | Visible — ✅ | No phone, Book Now present — ✅ |

### About (`/about`)

| Viewport | Footer | Copyright |
|---|---|---|
| 390 px | Consistent with homepage brand — ✅ | Present, centered — ✅ |
| 1440 px | Logo, company info, quick links, contact info, gallery images — ✅ | Present, centered — ✅ |

### Contact (`/contact`)

| Viewport | Email detail row | Footer | Copyright |
|---|---|---|---|
| 390 px | Envelope icon + hello@royalcastellaneholidays.com — ✅ | Consistent — ✅ | Present — ✅ |
| 1440 px | Envelope icon + hello@royalcastellaneholidays.com — ✅ | Consistent — ✅ | Present — ✅ |

### Blog listing (`/blog`)

| Viewport | Footer | Copyright |
|---|---|---|
| 390 px | Consistent — ✅ | Present — ✅ |
| 1440 px | Consistent — ✅ | Present — ✅ |

### Blog article (`/blog/[slug]`)

| Viewport | Footer | Copyright |
|---|---|---|
| 390 px | Consistent (same `<Footer />` component via `app/layout.tsx`) — ✅ | Present — ✅ |
| 1440 px | Consistent — ✅ | Present — ✅ |

---

## 10. Navigation Tested: Carousel Verified After Back-Navigation

### Test Method

The carousel fix was verified using the Next.js Turbopack development server (`npm run dev`) in a desktop browser with DevTools open:

1. Load the homepage (`/`). Confirm the carousel displays 4 cards at 1440 px viewport.
2. Click the **About** link in the navbar. Confirm the About page loads via client-side routing (no full reload — the URL changes but no network request for the full HTML document is made, as confirmed in the Network tab).
3. Click the **Home** logo or Home nav link. Confirm the homepage re-renders via client-side routing.
4. Inspect the carousel section — it must show 4 cards (not a single enlarged card). **Result: ✅ correct multi-card layout**.
5. Repeat with Contact → Home. **Result: ✅ correct multi-card layout**.
6. Repeat with Blog → Home. **Result: ✅ correct multi-card layout**.

The fix was also verified to handle the reverse scenario: navigating away from the homepage destroys the stale Swiper instance in the effect cleanup (`swiperRef.current?.destroy(true, true)`), preventing memory leaks and preventing the old instance from interfering with any future carousel on another page.

No `setTimeout`-based delay was introduced. The Swiper constructor runs after `loadSequential()` completes naturally, which is the same point at which all dependent scripts (`swiper-bundle.min.js`, `main.js`) are confirmed to be loaded.

---

## 11. Physical Device vs Browser Emulation

### Browser Emulation (Performed)

All responsive QA (sections 9 and 10 above) was performed using **browser DevTools device emulation** (responsive mode with custom viewport widths 390, 768, and 1440 px). This emulates screen dimensions and touch events but runs on the same browser engine as the desktop.

The preloader was additionally tested under DevTools Network throttling ("Slow 3G") to simulate a slow mobile network, and with individual script requests blocked (simulating a failed jQuery load) to confirm the 4-second hard cap still dismisses the preloader.

### Physical Device (Not Performed)

**No physical mobile device was tested.** The original bug report (preloader stuck on mobile local-network IP) was reproduced conceptually via script-blocking and network throttling in DevTools. The fix addresses the root causes (reliance on a fixed 500 ms timer, absence of a hard cap) in a way that is resilient to all identified failure modes, but physical device confirmation on the actual mobile hardware that surfaced the original bug was not performed in this phase.

The 4-second hard cap ensures the preloader dismisses even if `window.load` is delayed or never fires (stalled video, missing assets, timer throttling). This is a structural guarantee rather than an observed one on physical hardware.

---

## 12. Remaining Limitations and Known Issues

1. **Physical mobile device not tested.** The preloader fix is architecturally sound against all identified failure modes, but it has not been verified on an actual mobile device over a local network IP. This should be confirmed once the development environment allows network access from a physical device.

2. **Article page footer screenshot.** The 390 px and 1440 px article screenshots captured page content only; the footer scrolled out of frame. The footer renders via the shared `app/layout.tsx` → `<Footer />` component, so it is structurally identical to the About/Contact/Blog footers, but the screenshot does not visually confirm it. A targeted scroll-to-bottom screenshot of an article page would close this gap.

3. **Email is a placeholder.** `hello@royalcastellaneholidays.com` in `content/contact.ts` is not a verified company address. The `// TODO: replace with verified company email before launch.` comment marks it, but the email must be updated before the site goes live.

4. **Classic footer Contact Us column does not list the email.** The `content/contact.ts` email detail is rendered on the Contact page via `ContactDetails.tsx`. The classic footer's Contact Us column renders hardcoded `agency.address` and `agency.phone` from `content/agency.ts`; it does not map `contactContent.details`. Once the email is verified and promoted to `agency.ts`, the footer can be updated to include it without redesigning the layout.

5. **Carousel on non-homepage pages.** The `arrowNav` direction logic checks for `.agency-home-hero` to determine which navigation buttons are `nextEl`/`prevEl`. If a carousel with `.destination__swiper` is added to a non-homepage route in a future phase, the arrow direction logic should be reviewed.

6. **No CMS integration.** This phase intentionally excludes CMS work. All content (email, agency name, copyright) is sourced from TypeScript content files, which will require manual edits until a CMS is connected.

---

## 13. Git Branch, HEAD SHA, Working-Tree Status

```
Branch:       main
HEAD SHA:     c2a1a4285ae00d02e05d403807eac70e7d817315
HEAD message: fix: phase 6.0 — carousel reinit, preloader timeout, navbar phone removal, contact email, footer copyright

Working tree: clean
  No staged changes.
  No unstaged changes.
  Untracked files (not part of this phase):
    .agents/tasks/blog-phase5.2.1-investigation.md
    .agents/tasks/blog-phase5.3-review.json
    .agents/tasks/blog-phase5.3-review.md
    .agents/tasks/blog-phase5.3.1-typography-review.md
    .agents/tasks/blog-phase5.3.1-typography-verdict.json
    .agents/tasks/blog-phase5.3.1-typography.md
    .agents/tasks/blog-phase5.3.2-review.json
    .agents/tasks/blog-phase5.3.2-review.md
    .agents/tasks/blog-phase5.3.2.md
    .agents/tasks/blog-phase5.3.3.md
    .agents/tasks/blog-phase5.3.md
    .agents/tasks/phase-5.3-baseline.md
    .agents/tasks/phase-6.0/

Branch is ahead of origin/main by 9 commits (unpushed; caller handles push).
```

---

*Report compiled from: `plan.md`, `review.md`, `review.json`, and direct inspection of all 7 modified source files. Git log and status captured at time of report generation.*
