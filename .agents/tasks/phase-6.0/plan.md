# Implementation Plan — Phase 6.0

## Root Cause Analysis Summary

### Part 1 — Destination Carousel Bug
`main.js` calls `new Swiper(".destination__swiper", …)` once, at module-evaluation time. The script is loaded sequentially by `ScriptLoader.tsx`, which skips re-loading a script if its `<script>` tag is already in the DOM (the `existing` check). On the first visit the scripts load and Swiper initialises against the live DOM nodes. On client-side navigation away and back, React unmounts and remounts the `.destination__swiper` element (new DOM nodes), but `ScriptLoader` never calls the Swiper constructor again because the script element is still present. The stale Swiper instance holds a reference to the old (now-detached) element and has measured zero or partial slide widths; the new DOM element has no Swiper at all, so the CSS grid layout in `agency-brand.css` (each slide uses `grid-area: 1 / 1` for the overlay layout) makes all slides stack into the first column, filling the section with one enlarged card. `ScrollRestorer` has no interaction with this bug — it only calls `window.scrollTo`.

**Fix**: After all scripts have loaded for a given pathname, detect the `.destination__swiper` element in the DOM and call `new Swiper(…)` with the same configuration currently in `main.js` — but from inside `ScriptLoader`'s `useEffect`, which runs on every `pathname` change. Store the returned instance and call `.destroy(true, true)` in the effect cleanup so the old instance is torn down before each reinitialisation. This keeps `main.js` unchanged.

### Part 2 — Mobile Preloader Stuck Bug
`Preloader.tsx` uses a 500 ms `setTimeout`. That itself is fast enough, but `main.js` has a second preloader block:
```js
if ($('.preloader').length) {
  $('.preloader').delay(200).fadeOut(500);
}
```
This jQuery `.delay().fadeOut()` gives `opacity:0` and then `display:none` to `.preloader` via jQuery's internal queue. On mobile served over a local IP, jQuery scripts may not load at all (network delays, mixed-content restrictions, missing CORS headers for local assets) — the jQuery call never fires. When jQuery _does_ load, mobile browsers impose autoplay restrictions on video; `main.js` also has `window.initTestimonialScroll` which waits for `document.fonts.ready` — these are not the direct cause but illustrate that script-dependent dismissal is unreliable. The critical point is: the React `Preloader` component hides itself after 500 ms, but `main.js` re-shows it via `$('.preloader').delay(200).fadeOut(500)` — actually that call hides it. The real risk is that if jQuery fails to load (blocked/slow network on mobile IP), the `$('.preloader').delay(200).fadeOut(500)` call never executes; but since React already removes the element via `setHidden(true) → return null`, the element is gone from the DOM. So the `main.js` jQuery block would have no effect regardless.

Revisiting: `Preloader.tsx` sets `hidden = true` after 500 ms and returns `null`, which removes the DOM node entirely. This should always work. The actual mobile issue is likely that `main.js` does not finish loading (the sequential chain stalls on a slow network) which blocks `initHeadingAnimation` and `initTestimonialScroll`, but the preloader itself should still dismiss.

However, re-examining `Preloader.tsx`: it uses a 500 ms timer — if any top-level script execution blocks the browser thread for more than 500 ms (which is realistic during sequential script loading on mobile), the timer callback fires but React's re-render is deferred until the main thread is free. In a worst case, if a script in the sequential load chain errors _after_ the 500 ms but before React processes the state update, the user sees a stuck spinner. More critically, `main.js` itself runs `$('.preloader').delay(200).fadeOut(500)` synchronously at module evaluation — if jQuery is not yet available when `main.js` runs, this throws and the preloader is never touched by jQuery. But if `preloader` is already `null` (removed by React), that's fine.

The real stuck-preloader scenario on mobile: the 500 ms `setTimeout` fires, sets `hidden = true`, React enqueues a re-render. But if the page is in a background tab or the browser has throttled timers (mobile browsers throttle `setTimeout` in background/offscreen contexts), the timer callback may be delayed indefinitely. Additionally, if the component unmounts before the timer fires (page transition), the cleanup function clears the timer, but on a fresh page load, the component is simply never cleared.

**Definitive fix**: Replace the fixed 500 ms timer with a window `load` event listener that also has a hard 4-second cap. `window.load` fires after all resources (images, stylesheets, non-deferred scripts) have loaded. If that event takes longer than 4 seconds (or never fires — e.g., a stalled video resource), the 4-second cap dismisses the preloader. The transition from visible to hidden uses a CSS fade-out class rather than abrupt removal, so there is no flash. The preloader element stays in the DOM briefly during the fade, then is removed.

### Part 3 — Remove Phone Number from Navbar
In `Header.tsx`, the phone number is in `div.header-call-info` inside `div.header-right-wrapper` (col-lg-4). It reads from `agency.phone`. The same `agency.phone` data appears in `MobileMenu.tsx` as `li.rc-mnav__call` and in `Sidebar.tsx` as a list item — both of those are contextually appropriate (mobile nav and information panel) and must stay. Only the `header-call-info` div in `Header.tsx` is to be removed. The `header-right-wrapper` will then contain only `div.header-sidebar` (which wraps `header-btn`), keeping the Book Now CTA right-aligned.

### Part 4 — Add Email to Contact Page
`content/contact.ts` defines `ContactDetail` with `kind: "address" | "phone"`. The email must be added as a new detail with `kind: "email"` (a new literal to add to the union) or reuse a compatible pattern. Looking at `ContactDetails.tsx`, it renders based on `detail.kind`: `'phone'` gets a `PhoneIcon` and an `<a>` link; `'address'` gets a `PinIcon` and an `<address>` element; anything else falls to a plain `<p>`. An email detail needs `kind: "email"`, a mail icon, and an `<a href="mailto:…">` link. The `ContactDetail` type in `contact.ts` must be extended to allow `kind: "email"`, and `ContactDetails.tsx` must handle it. The email value and href go into `contactContent.details` in `contact.ts`, not hardcoded in JSX. `agency.ts` does not need to change (the email is not yet a verified agency-level fact; it lives in `contact.ts` as a contact detail).

### Part 5 — Footer Consistency
`Footer.tsx` is a single shared component. It already renders two distinct variants: the homepage variant (`isCreative = pathname === '/'`) and the classic variant for all other pages. The classic variant (`main-footer-one classic`) uses `style.css` rules that apply the same forest-coast background image, same dark olive gradient, same typography, and same colour palette as the homepage footer. The copyright line (`© agency.name`) is present in the classic footer's `footer-bottom`. The homepage footer omits a copyright line in its `footer-bottom` (it only shows the animated brand name). The classic footer already includes address, phone, navigation links, gallery images, logo, and copyright.

Actual gaps found:
1. The classic footer's `footer-bottom` has an empty second column (`div.col-lg-6`) with no content — this is a visual imbalance on wide screens.
2. The homepage `footer-bottom` has no copyright — the animated brand fills it, but copyright is completely absent from the homepage.
3. The classic footer renders `h3.footer-title` (uses `font-size` from `style.css` for `.footer-widget-content .footer-title` = 34px + uppercase) but the homepage variant uses `h1.footer-title` — a minor semantic inconsistency that also causes a visual size mismatch when comparing pages side-by-side. However `style.css` targets `.footer-widget-content .footer-title` with no element selector, so both render the same visually. This is fine as-is.
4. The classic footer's Contact Us column only shows address and phone — no email. Once Part 4 adds email to `contactContent.details`, the classic footer's Contact Us column should also reflect it. But the classic footer renders its Contact Us column with hardcoded JSX (`agency.address`, `agency.phone`) rather than mapping `contactContent.details`. After Part 4 adds email to `content/contact.ts`, the classic footer's Contact column needs to also render the email from `agency` (or we update Footer to use `contactContent.details` for the contact column).

The plan addresses all four points with minimal changes.

---

## Implementation Plan

- [ ] 1. **Fix the destination carousel on client-side navigation** (`components/ScriptLoader.tsx`)

  After the sequential script-loading loop completes (all scripts loaded), and only when the pathname points to a page that contains `.destination__swiper`, destroy any existing Swiper instance for that element and reinitialise it with the exact configuration currently in `main.js` for `destination__swiper`. Store the instance in a ref. The effect cleanup destroys the instance before the next run. Use `window.Swiper` (cast to `any`) — do not import Swiper as a module; it is already on `window` after the sequential load.

  Concretely: at the top of `ScriptLoader`, add a `swiperRef = useRef<any>(null)`. After `loadSequential` finishes (before the `ScrollTrigger.refresh()` call), add:
  ```ts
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
  In the effect cleanup:
  ```ts
  swiperRef.current?.destroy(true, true);
  swiperRef.current = null;
  ```
  Also add `swiperRef` to the `cleanupTestimonialScroll` return block so both are cleaned up together.

  Files: `components/ScriptLoader.tsx`

  Verify: Start dev server (`npm run dev`). Navigate to the homepage — carousel shows multiple cards. Navigate to About, then back to Homepage via nav link. Carousel must again show multiple cards without a refresh. Repeat with Contact → Homepage.

---

- [ ] 2. **Fix the mobile preloader** (`components/Preloader.tsx`, `public/assets/css/agency-brand.css`)

  Replace the 500 ms `setTimeout` in `Preloader.tsx` with a `window load` listener plus a 4-second hard cap. Add a CSS fade-out so the preloader transitions out smoothly before the React node is removed.

  **In `Preloader.tsx`**: Change the `useEffect` body to:
  ```tsx
  useEffect(() => {
    let dismissed = false;

    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      // Add a fade-out class, then remove the element after the transition.
      const el = document.querySelector('.preloader') as HTMLElement | null;
      if (el) {
        el.classList.add('preloader--out');
        // Remove from DOM after CSS transition (500ms) completes.
        const tid = setTimeout(() => setHidden(true), 520);
        return () => clearTimeout(tid);
      } else {
        setHidden(true);
      }
    };

    // Primary trigger: everything loaded.
    const onLoad = () => dismiss();
    window.addEventListener('load', onLoad);

    // Hard cap: never block longer than 4 seconds regardless of what stalls.
    const cap = setTimeout(dismiss, 4000);

    return () => {
      window.removeEventListener('load', onLoad);
      clearTimeout(cap);
    };
  }, []);
  ```

  Note: `dismiss` has an inner `setTimeout` that sets hidden after the CSS transition; this inner timer's cleanup is not reachable from the outer cleanup. To keep the code clean, use a module-level `let hideTimer: ReturnType<typeof setTimeout>` ref inside the component, or use a `useRef` to hold the hide timer so it can be cleared on unmount:
  ```tsx
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let dismissed = false;

    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      setFadingOut(true); // triggers CSS transition via class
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
  Add a second state variable `fadingOut` (initially `false`). The render becomes:
  ```tsx
  if (hidden) return null;
  return <div className={`preloader${fadingOut ? ' preloader--out' : ''}`}><div className="loader"></div></div>;
  ```

  **In `public/assets/css/agency-brand.css`** (append only, do not modify existing rules), add:
  ```css
  /* Preloader fade-out: smooth exit before React removes the node. */
  .preloader--out {
      opacity: 0;
      transition: opacity 0.5s ease;
      pointer-events: none;
  }
  ```

  Files: `components/Preloader.tsx`, `public/assets/css/agency-brand.css`

  Verify: `npm run dev`. Open in a desktop browser — preloader fades out within ~1 second of load. Simulate mobile using DevTools device emulation (disable cache, throttle to "Slow 3G") — preloader fades out at most 4 seconds after navigation starts. Open browser DevTools Network panel, block `jquery.js` to simulate a failed script — the preloader still dismisses within 4 seconds.

---

- [ ] 3. **Remove phone number from navbar** (`components/Header.tsx`)

  Delete the entire `div.header-call-info` block (the JSG block containing `phoneSvg`, "Call:", and the `<a href={agency.phone.href}>` link) from the `header-right-wrapper` div. Also remove the `phoneSvg` JSX constant (the `<svg>` for the headphone icon) since it is now unused.

  The `header-right-wrapper` will contain only `div.header-sidebar` → `div.header-btn` → the Book Now link. The right column remains right-aligned because the existing flexbox layout on `header-right-wrapper` will simply collapse the removed child. No CSS change is needed: the template's flex rules on `.header-right-wrapper` already handle a single child (the button is styled independently).

  Do not touch `MobileMenu.tsx` (the `li.rc-mnav__call` phone link belongs in the mobile nav and must stay) or `Sidebar.tsx` (phone in the info panel stays).

  Files: `components/Header.tsx`

  Verify: `npm run dev`. Load desktop view — confirm no phone number appears in the top header bar. Confirm Book Now CTA remains and is correctly positioned. Confirm mobile menu (hamburger → open) still shows the phone call link in the mobile nav panel.

---

- [ ] 4. **Add temporary email to Contact page** (`content/contact.ts`, `components/ContactDetails.tsx`)

  **Step A — extend the type and add the email detail in `content/contact.ts`:**

  Change the `ContactDetail` type's `kind` union from `"address" | "phone"` to `"address" | "phone" | "email"`. Add an email entry to `contactContent.details`:
  ```ts
  // TODO: replace with verified company email before launch.
  { id: "email", kind: "email", label: "Email us", value: "hello@royalcastellaneholidays.com", href: "mailto:hello@royalcastellaneholidays.com" },
  ```
  Place it after the phone entry. Add the `// TODO` comment on the line above the entry so it is visible to any editor.

  **Step B — render email in `ContactDetails.tsx`:**

  Add a `MailIcon` SVG component (inline, same style as `PhoneIcon` and `PinIcon`, 22×22 viewBox 0 0 24 24). Add a branch for `kind === 'email'` in the render:
  - Icon: `MailIcon`
  - Element: `<a className="rc-contact-details__value rc-contact-details__phone" href={detail.href}>` (reuse `.rc-contact-details__phone` class so the email link inherits the same interactive styles as the phone link — no new CSS needed)

  The `ContactDetail` type is defined in `contact.ts` and exported; `ContactDetails.tsx` imports `ContactDetail` from there. After the type change, TypeScript will ensure the new `kind` value is handled.

  Files: `content/contact.ts`, `components/ContactDetails.tsx`

  Verify: `npm run dev`. Open `/contact` — an email row appears below the phone row in the left panel, showing the envelope icon, "Email us" label, and `hello@royalcastellaneholidays.com` as a `mailto:` link. Inspect DevTools to confirm `href="mailto:hello@royalcastellaneholidays.com"`. Run `npm run build` (or `npx tsc --noEmit` if a check script exists) — no TypeScript errors.

---

- [ ] 5. **Footer consistency: copyright on homepage + empty column fix** (`components/Footer.tsx`, `public/assets/css/agency-brand.css`)

  Two targeted changes, neither redesigns the homepage footer:

  **Change A — Add copyright to the homepage footer.**
  In the homepage branch (`isCreative === true`), the `footer-bottom` currently only has the animated brand name row. Add a `© agency.name` copyright paragraph above (or below) the brand row. Use a small, muted style that does not compete with the animated brand name. Place it in a separate column or in the same row at a lower opacity. Concretely: add a new row above `footer-bottom` or add it inside the existing `footer-bottom` as a second `col-lg-12` with a small copyright span:
  ```tsx
  <div className="footer-bottom">
    <div className="row">
      <div className="col-lg-12 text-center">
        <p className="rc-footer-copyright">© {agency.name}</p>
      </div>
    </div>
    <div className="row">
      <div className="col-lg-12 text-center">
        <div className="footer-automation-title">
          <p className="rc-footer-brand">{agency.name}</p>
        </div>
      </div>
    </div>
  </div>
  ```

  **Change B — Fill the empty right column in the classic footer.**
  The classic footer's `footer-bottom` has `col-lg-6` on the left (copyright) and an empty `col-lg-6` on the right. This is a visual gap. Add the year and a brief rights note, or simply remove the empty column and make the copyright full-width (`col-lg-12`):
  ```tsx
  <div className="footer-bottom">
    <div className="row">
      <div className="col-lg-12 text-center">
        <div className="copyright-text">© {agency.name}</div>
      </div>
    </div>
  </div>
  ```
  This matches the homepage footer's centered text-center approach and avoids inventing any legal copy.

  **In `public/assets/css/agency-brand.css`** (append), add styles for the homepage copyright line:
  ```css
  /* Homepage footer copyright: subtle, below the brand name animation. */
  .rc-footer-copyright {
      margin: 0 0 0.75rem;
      font-family: var(--text-font);
      font-size: 0.8rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: rgb(255 255 255 / 45%);
  }
  ```

  Files: `components/Footer.tsx`, `public/assets/css/agency-brand.css`

  Verify: `npm run dev`. Open `/` — confirm copyright text (`© Royal Castellane Holidays`) appears in the footer, and the animated brand name still animates on scroll. Open `/about`, `/contact`, `/blog` — confirm each page footer shows the copyright text, the same background, logo, quick links, contact info and gallery images as before. Confirm the right empty column is gone on inner pages.

---

## Digest

### `components/ScriptLoader.tsx`
- Block: the entire `useEffect` body, specifically the `loadSequential` async function and its returned cleanup.
- Change: add `swiperRef = useRef<any>(null)` at component level; after the sequential load completes, destroy+reinitialise `.destination__swiper` using `window.Swiper`; destroy in cleanup.
- Test covering it: manual navigation test (Homepage → About → Homepage) confirms multi-card carousel.
- Build/test command: `npm run dev` (Turbopack dev server).
- Current state: effect runs on every `pathname` change but only loads scripts that are not yet in the DOM; Swiper is never reinitialised on subsequent visits.

### `components/Preloader.tsx`
- Block: the entire component (22 lines). `useState(false)` for `hidden`, single `useEffect` with 500 ms `setTimeout`.
- Change: replace with two state variables (`hidden`, `fadingOut`), `window load` + 4 s cap pattern, fade-out class applied before removal.
- Test: DevTools throttle + blocked jQuery simulation.
- Build/test: `npm run dev`.
- Current state: 500 ms hard-coded dismiss; works on fast desktop but can be indefinitely deferred on slow mobile / background tab.

### `components/Header.tsx`
- Block: `phoneSvg` constant (lines 24–34) and `div.header-call-info` block (lines ~79–81).
- Change: delete both; nothing else in the file is affected.
- Test: desktop view confirms no phone in header; mobile nav panel still shows phone.
- Build/test: `npm run dev`.
- Current state: phone SVG + number rendered in `header-right-wrapper` col-lg-4.

### `content/contact.ts`
- Block: `ContactDetail` type (kind union, line ~32) and `contactContent.details` array (lines ~65–68).
- Change: add `"email"` to kind union; add email object to details array with `// TODO` comment.
- Test: TypeScript build passes; `/contact` renders email row.
- Build/test: `npx tsc --noEmit` or `npm run build`.
- Current state: `kind` is `"address" | "phone"` only; details has two entries.

### `components/ContactDetails.tsx`
- Block: `PhoneIcon`/`PinIcon` constants (lines 1–17) and the render branch inside `details.map` (lines ~36–47).
- Change: add `MailIcon` SVG; add `kind === 'email'` branch rendering a `mailto:` anchor with `MailIcon`.
- Test: `/contact` page — email row visible with icon and correct `mailto:` href.
- Build/test: `npm run dev`.
- Current state: handles `'phone'` (PhoneIcon + `<a>`) and `'address'` (PinIcon + `<address>`); anything else gets `<p>`.

### `components/Footer.tsx`
- Block: homepage branch `footer-bottom` (lines ~52–59); classic branch `footer-bottom` (lines ~96–103).
- Change: homepage — add `rc-footer-copyright` paragraph before the brand animation row; classic — replace two-column bottom with single centered copyright column.
- Test: `/ ` has copyright; `/about`, `/contact`, `/blog` have copyright; homepage animated brand unchanged.
- Build/test: `npm run dev`.
- Current state: homepage footer has no copyright; classic footer has copyright in left col only with empty right col.

### `public/assets/css/agency-brand.css`
- Block: append only (never modify existing rules). Two new rule blocks added at the end of the file.
- Change A: `.preloader--out { opacity: 0; transition: opacity 0.5s ease; pointer-events: none; }` — smooth preloader exit.
- Change B: `.rc-footer-copyright { … }` — muted copyright style for homepage footer.
- Test: preloader fades rather than snapping; homepage copyright is visually subtle.
- Build/test: `npm run dev` visual inspection.
- Current state: no `.preloader--out` rule; no `.rc-footer-copyright` rule.
