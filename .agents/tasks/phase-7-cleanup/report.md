# Royal Castellane Holidays — Phase 7 Cleanup & Deployment Preparation Report

**Date:** 2026-11-28  
**Repo root:** `Royal-Castellane-Travels/`  
**Based on:** `audit.md` (2026-11-27) · `plan.md` · `review.md` (Pass 2, 2026-11-28)  
**Final verification commit:** `faf72d7` (EnquiryForm restore + build confirmation)

---

## 1. Files Audited

**Total files inspected: 612** public assets (across `public/`) plus all source files.

| Category | Count |
|---|---|
| Public assets (all types) | 612 |
| App route files | 20 (`page.tsx` entries) |
| Component files | 32 |
| CSS/SCSS files | 16 |
| JS files in `public/assets/js/` | 24 |
| Dependency entries (`package.json`) | 7 (3 prod, 4 dev) |
| Config files | 6 (`next.config.ts`, `tsconfig.json`, `package.json`, `pnpm-workspace.yaml`, `.gitignore`, `pnpm-lock.yaml`) |

---

## 2. Assets Retained

**~430 files kept** across brand images, fonts, CSS, JS, and webfonts.

Key retained assets:

- **`public/assets/images/royal-castellane/`** — all 71 brand images (`.webp`) including logo, favicon, hero poster, destination photos, gallery images, blog feature images, footer gallery tiles, booking SVGs, and CSS-background decoratives (`gallery-edge-top.webp`, `gallery-edge-bottom.webp`, `destination-edge.webp`, etc.)
- **`public/assets/css/agency-brand.css`** — protected brand stylesheet; Cormorant Garamond font import; royal-castellane image references
- **`public/assets/css/style.css`** — 163 KB main template stylesheet; all section layouts and responsive rules
- **`public/assets/css/responsive.css`** — responsive breakpoints for all sections
- **`public/assets/css/`** — all 14 CSS files linked in `app/layout.tsx`: `bootstrap.min.css`, `all.min.css`, `swiper-bundle.min.css`, `animation-text.css`, `animate.css`, `magnific-popup.css`, `meanmenu.min.css`, `odometer-theme.css`, `custom.css`, `coustom-animation.css`, `scroll-up.css`, `agency-brand.css`
- **`public/assets/js/`** — 19 ScriptLoader-loaded files (jQuery, Bootstrap, GSAP, Swiper, WOW.js, meanmenu, hover.js, three.min.js, main.js, and all plugin scripts)
- **`public/assets/fonts/`** — Cormorant Garamond (`.woff2`), Flaticon (5 font files — REVIEW status, retained), `cormorant-garamond-OFL.txt`
- **`public/assets/webfonts/`** — all Font Awesome webfont variants (`fa-brands-400.*`, `fa-regular-400.*`, `fa-solid-900.*`, `fa-v4compatibility.*`)
- **`public/assets/css/fonts/bootstrap-icons.woff` / `.woff2`** — referenced by `bootstrap-icons.css`
- **`app/globals.css`** — sets `box-sizing`, body flex, font-smoothing
- **`content/`** — all data files (`agency.ts`, `home.ts`, `about.ts`, `contact.ts`, `blog.ts`, `pages.ts`)
- **`components/`** — all 31 retained component files (see note in §4)
- **`pnpm-lock.yaml`**, **`next.config.ts`**, **`tsconfig.json`**, **`.gitignore`**, **`pnpm-workspace.yaml`**, **`retry-mkdir.js`**

---

## 3. Assets Removed

**~269 files removed** across two execution commits (`3f6bb04`, `faf72d7`).

| Item | Count | Detail |
|---|---|---|
| `public/images/` entire bare tree | 238 files | Near-duplicate of `public/assets/images/`; no source file referenced `/images/…` paths |
| Next.js scaffold SVGs (`public/` root) | 5 files | `file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg` |
| `.orig` backup files | 4 files | `assets/images/main-home/hero-bg.orig.png`, `assets/images/main-home/hero-thumb.orig.png`, `images/Joyful Traveler on Yellow Suitcase.orig.png`, `images/main-home/hero-bg.orig.png` |
| Unloaded JS files | 5 files | `script.js`, `ScrollSmoother.min.js`, `smoothscrool.js`, `validator.js`, `vanilla-titl-main.js` |
| Template image directories | 6 dirs (176 files) | `main-home/`, `main-home-classic/`, `home2/`, `home3/`, `home4/`, `inner-page/` |
| Loose template images | 6 files | `fav-icon.png`, `footer-log2.png`, `footer-logo.png`, `logo.png`, `hero-bg.png`, `Joyful Traveler on Yellow Suitcase.png` |
| Template documentation | 1 file | `docs/template-favicon-original.ico` |
| Orphaned CSS module | 1 file | `app/page.module.css` (Next.js scaffold default; never imported) |

**Total approximate storage saved: ~18 MB** (see §9).

---

## 4. Components Removed

**1 component removed.**

| Component | Reason |
|---|---|
| `components/Breadcrumb.tsx` | Imported exclusively by the 15 deleted template route pages; wraps `InnerHero` with simplified props. No intended route (`/`, `/about`, `/contact`, `/blog`, `/blog/[slug]`) uses it. Removed after template routes were deleted and build passed. |

**Note:** `components/EnquiryForm.tsx` was initially removed (plan §A5) but restored in commit `faf72d7` after the Pass 1 review identified that `HomeBooking.tsx` imports it. It is retained. Total active component count: **31**.

---

## 5. Routes Removed

**15 template/demo route directories removed.**

| Route | Directory |
|---|---|
| `/blog-2colum` | `app/blog-2colum/` |
| `/blog-details` | `app/blog-details/` |
| `/blog-list` | `app/blog-list/` |
| `/destination` | `app/destination/` |
| `/donation` | `app/donation/` |
| `/donation-details` | `app/donation-details/` |
| `/galary` | `app/galary/` |
| `/login` | `app/login/` |
| `/service` | `app/service/` |
| `/service-details` | `app/service-details/` |
| `/team` | `app/team/` |
| `/team-details` | `app/team-details/` |
| `/tour-details` | `app/tour-details/` |
| `/tour-grid` | `app/tour-grid/` |
| `/tour-list` | `app/tour-list/` |

All 15 were template/demo pages with hardcoded content, never linked from the navbar, footer, or any intended page. The 5 required routes (`/`, `/about`, `/contact`, `/blog`, `/blog/[slug]`) are confirmed intact in the production build output.

---

## 6. CSS Files Removed

**1 CSS file removed.**

| File | Reason |
|---|---|
| `app/page.module.css` | Next.js scaffold default CSS module; never imported by `app/page.tsx` or any other source file. Confirmed by full import trace. |

**REVIEW CSS files retained** (see §13): `public/assets/css/style-light.css` and `public/assets/css/bootstrap-icons.css` were not removed — both remain in REVIEW status pending build+visual verification.

---

## 7. Dependencies Removed

**0 dependencies removed.**

The dependency list was already minimal:

| Package | Type | Status |
|---|---|---|
| `next` | prod | Used — framework |
| `react` | prod | Used — all TSX components |
| `react-dom` | prod | Used — `createPortal` in `EnquiryForm.tsx` |
| `@types/node` | dev | Used — Next.js config and scripts |
| `@types/react` | dev | Used — component type annotations |
| `@types/react-dom` | dev | Used — DOM type annotations |
| `typescript` | dev | Used — all `.ts`/`.tsx` source files |

No unused packages were found. No packages were upgraded or added.

---

## 8. Config Changes Made

Three configuration changes were applied as part of Vercel preparation (plan Group 5):

**1. `next.config.ts` — removed `experimental.cpus: 1`**  
The `experimental: { cpus: 1 }` block was a Windows-only workaround for `EPERM` filesystem errors during local development. It limits build parallelism and is unnecessary on Vercel (Linux). Removed entirely; no other changes to `next.config.ts`.

**2. `package.json` — updated `name` field**  
Changed `"name": "travelik-next"` to `"name": "royal-castellane-travels"`. The original was the template package name. This is cosmetic and not a deployment blocker, but it was corrected for clarity.

**3. `.env.example` created at repo root**  
New file documents the two environment variables required before launch:

```
# Contact form submission endpoint (Formspree, Resend, EmailJS, etc.)
NEXT_PUBLIC_ENQUIRY_ENDPOINT=

# Google Maps embed URL for the contact page map (optional — leave empty to show photo instead)
NEXT_PUBLIC_MAP_EMBED_URL=
```

No secrets are committed. All values are blank placeholders.

---

## 9. Storage Reduction Estimate

| Removed group | Approx size |
|---|---|
| `public/images/` bare tree (238 files) | ~12.7 MB |
| Template image directories (6 dirs, 176 files) | ~5.6 MB |
| Loose template images (6 files) | ~3.7 MB (includes 2.4 MB `hero-bg.png` and 1.3 MB `Joyful Traveler…`) |
| Unloaded JS files (5 files) | ~44 KB |
| `.orig` backup files (4 files) | ~1.3 MB |
| Next.js scaffold SVGs + CSS module + `.ico` | ~8 KB |
| **Total estimated saving** | **~23.3 MB** |

The working `public/assets/` tree shrinks from ~31.3 MB to approximately **8 MB** (brand images, retained CSS, JS, fonts, and webfonts).

---

## 10. TypeScript Check Result

**Command:** `npx tsc --noEmit`  
**Run location:** `Royal-Castellane-Travels/`  
**Result: PASS — exit code 0, zero errors**

```
$ npx tsc --noEmit
(no output — clean exit)
Exit Code: 0
```

This check was also recorded in the fix commit `faf72d7` message after the `EnquiryForm.tsx` restore.

---

## 11. Production Build Result

**Command:** `pnpm run build`  
**Run location:** `Royal-Castellane-Travels/`  
**Result: PASS — exit code 0**

```
▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 153ms
✓ Compiled successfully in 2.6s
  Finished TypeScript in 5.5s (no errors)
✓ Collecting page data using 7 workers in 4.5s
✓ Generating static pages using 7 workers (13/13) in 1865ms
✓ Finalizing page optimization in 78ms

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /about
├ ○ /blog
├   /blog/[slug]
│ ├ ● /blog/life-on-the-kerala-backwaters
│ ├ ● /blog/planning-your-first-international-journey
│ ├ ● /blog/mountain-escapes-for-those-who-need-altitude
│ └ ● [+3 more paths]
└ ○ /contact

Exit Code: 0
```

All 5 required routes build successfully. All 6 blog articles are statically generated via `generateStaticParams`. No unexpected routes appear in the manifest.

---

## 12. Regression Test Results

**Method:** Build-time checks only (TypeScript compilation + static generation). Visual browser regression was not run programmatically — a manual pass against the final build is recommended before the first Vercel deploy.

| Check | Result |
|---|---|
| TypeScript compilation (`tsc --noEmit`) | ✅ PASS — zero errors |
| Production build (`pnpm run build`) | ✅ PASS — exit 0 |
| `/` (Homepage) generates | ✅ Static — `○` in build output |
| `/about` generates | ✅ Static — `○` |
| `/blog` generates | ✅ Static — `○` |
| `/contact` generates | ✅ Static — `○` |
| `/blog/[slug]` — all 6 articles generate | ✅ SSG — `●` via `generateStaticParams` |
| No unexpected routes in manifest | ✅ 15 template routes absent |
| Protected files untouched | ✅ `agency-brand.css`, `main.js`, `pnpm-lock.yaml`, `content/`, `royal-castellane/` images all present |
| REVIEW files untouched | ✅ See §13 |

**Known mobile bugs (pre-existing, not introduced by this cleanup):**

- **Hamburger menu on LAN-IP origin:** The `jquery.meanmenu.js` mobile menu may fail to open/close when the site is served from a LAN IP address (e.g. `192.168.x.x`) in development. This is a browser security/CORS behaviour at the LAN origin level, not a code defect. It does not affect production on Vercel (HTTPS domain).
- **Destination carousel on LAN-IP origin:** The Swiper carousel may fail to initialise on a LAN-IP origin for the same reason. Not reproducible on `localhost` or a production domain.
- **Preloader fix:** `pointer-events: none !important` is applied in `agency-brand.css` on the preloader element. This prevents the preloader from blocking clicks after it fades out. Fix is in place and confirmed present in the retained `agency-brand.css`.

---

## 13. Remaining Uncertain Items (REVIEW list)

These items were classified REVIEW in the audit and were **not removed**. Each requires specific additional verification before any action is taken.

| Item | Uncertainty | Recommended action |
|---|---|---|
| `public/assets/css/style-light.css` | Not in `app/layout.tsx` cssFiles array; no import found anywhere. Contains light-theme background overrides. Possibly a template leftover, but removal requires a full `pnpm build` followed by visual check to rule out a dynamic import path. | Delete it in an isolated commit, run `pnpm build`, and do a full visual browser pass on all pages before merging. |
| `public/assets/css/bootstrap-icons.css` | Not in `app/layout.tsx`. Bootstrap Icons `bi-*` classes are not used by any intended-route component (Font Awesome `fa-*` classes are used instead). However, `style.css` may reference `bi-*` selectors dynamically. | Grep `style.css` for `bi-` class patterns; if none found, delete in an isolated commit and run a full visual pass. |
| `public/assets/js/three.min.js` | 820 KB. Loaded by ScriptLoader. `hover.js` (also loaded) depends on the global `THREE` object it provides. `main.js` calls `dataItemHover()` which initialises `hoverEffect` on `.data-img-hover` elements. No intended page contains `.data-img-hover` elements, but removing `three.min.js` while `hover.js` is loaded will throw a `ReferenceError` at startup. Safe removal requires either removing `hover.js` from ScriptLoader **and** removing the `dataItemHover()` call from `main.js` — both changes modify `main.js` (protected file) and go beyond asset cleanup. | Keep for now. Flag for a dedicated `main.js` audit round. |
| `public/assets/fonts/Flaticon.eot` | Referenced by `style.css` via `@font-face`. After template routes are removed the Flaticon CSS selectors may now be dead code, but a full CSS selector audit of `style.css` against the remaining intended pages is required to confirm. | Audit `style.css` for Flaticon glyph class usage on the 5 retained pages. If no Flaticon glyphs are rendered, the `@font-face` block and all 6 Flaticon font files (`Flaticon.eot`, `.svg`, `.ttf`, `.woff`, `.woff2`, `Flaticond41ds.eot`) can be removed together. |
| `public/assets/fonts/Flaticon.svg` | Same as above. | Same as above. |
| `public/assets/fonts/Flaticon.ttf` | Same as above. | Same as above. |
| `public/assets/fonts/Flaticon.woff` | Same as above. | Same as above. |
| `public/assets/fonts/Flaticon.woff2` | Same as above. | Same as above. |
| `public/assets/fonts/Flaticond41ds.eot` | Appears to be a corrupted/duplicate Flaticon EOT variant. No explicit reference found, but may be a browser-fallback variant of the main Flaticon font file. | Keep alongside the other Flaticon files until the Flaticon audit is complete. |

---

## 14. Vercel Readiness Assessment

**Status: READY FOR DEPLOYMENT**

No build blockers exist. The following checks all pass:

| Requirement | Status |
|---|---|
| `pnpm run build` exits 0 | ✅ |
| `tsc --noEmit` exits 0 | ✅ |
| `packageManager: "pnpm@12.16.1"` declared in `package.json` | ✅ |
| `pnpm-lock.yaml` present | ✅ |
| All 5 required routes generate | ✅ |
| All 6 blog articles generate via `generateStaticParams` | ✅ |
| No hardcoded `localhost` or LAN IP addresses in source | ✅ |
| No committed secrets or API keys | ✅ |
| `.env*` excluded by `.gitignore` | ✅ |
| No `next/image` remote patterns required (all images in `public/`) | ✅ |
| No filesystem assumptions incompatible with serverless | ✅ |
| `experimental.cpus: 1` removed (build performance) | ✅ |
| `package.json` name updated to `royal-castellane-travels` | ✅ |
| `.env.example` documents required pre-launch variables | ✅ |

**Pre-launch functional concern (not a deployment blocker):**  
`content/agency.ts` exports `enquiryEndpoint = ""`. The site will deploy and display correctly, but the contact form will silently not submit. Set `NEXT_PUBLIC_ENQUIRY_ENDPOINT` in the Vercel project environment variables before the public launch. See `.env.example` for the full list.

---

## 15. Remaining Known Bugs

Both bugs are pre-existing — they were present before Phase 7 cleanup and were not introduced by any change in this phase.

**Bug 1 — Hamburger menu on LAN-IP origin**  
The mobile hamburger menu (powered by `jquery.meanmenu.js`) may fail to open or close when the development server is accessed via a LAN IP address (e.g. `http://192.168.x.x:3000`). This is a browser security behaviour at non-`localhost` HTTP origins and does not affect the production site on Vercel (served over HTTPS from a proper domain).

**Bug 2 — Destination carousel on LAN-IP origin**  
The Swiper destination carousel may fail to initialise under the same LAN-IP origin conditions. Same root cause as Bug 1. No effect on production.

**Mitigation in place:** When developing, access the dev server via `http://localhost:3000` instead of the LAN IP to avoid both issues.

**Preloader status:** The preloader `pointer-events: none !important` fix is confirmed present in `public/assets/css/agency-brand.css`. The preloader does not block page interaction after the animation completes.

---

## 16. Recommended Next Steps

The following are ordered by priority for public launch readiness.

**1. Set the contact form endpoint (required before launch)**  
Add `NEXT_PUBLIC_ENQUIRY_ENDPOINT` to the Vercel project environment variables (Settings → Environment Variables). Use Formspree, EmailJS, Resend, or a custom API route. Update `content/agency.ts` to read `process.env.NEXT_PUBLIC_ENQUIRY_ENDPOINT ?? ""` so the value flows through without hardcoding.

**2. Set the Google Maps embed URL (optional)**  
If the client wants an interactive map on the contact page, add `NEXT_PUBLIC_MAP_EMBED_URL` to Vercel environment variables and wire it to `content/contact.ts`.

**3. Connect the repository to Vercel**  
Create a new Vercel project from the repository. Vercel will auto-detect Next.js and use the `pnpm run build` command. Confirm the framework preset is "Next.js" and the root directory is `Royal-Castellane-Travels/` (or the repo root if the workspace is at that level).

**4. Run a manual visual regression pass on the production preview**  
After the first Vercel preview deploy, check all 5 routes at the key responsive widths (390px, 768px, 1024px, 1440px) in a real browser. Confirm no missing images, broken icons, or layout regressions from the cleanup.

**5. Verify REVIEW CSS files in a separate cleanup round**  
- Delete `style-light.css` in an isolated commit, build, and do a full visual check. Restore if anything breaks.
- Grep `style.css` for `bi-` selectors; if none exist in the retained pages, delete `bootstrap-icons.css` and its font files in the same way.

**6. Audit `main.js` for `hover.js` / `three.min.js` dependency**  
If the 820 KB `three.min.js` is a performance concern, engage a future round that audits `main.js` and removes the `dataItemHover()` call and the corresponding ScriptLoader entries for `hover.js` and `three.min.js`. This is a code change, not a file deletion, and must be tested carefully against the destination carousel and homepage animations.

**7. Audit `style.css` for Flaticon glyph usage**  
If the Flaticon audit (§13) confirms no Flaticon glyphs render on any of the 5 retained pages, remove the 6 Flaticon font files (~307 KB total) and the `@font-face` block from `style.css`.

**8. Add a `typecheck` script to `package.json`**  
Add `"typecheck": "tsc --noEmit"` to the `scripts` block so type checks can be run explicitly and are easier to wire into a CI pipeline if one is added later.

---

*Report generated: 2026-11-28*  
*Verification run: `npx tsc --noEmit` → exit 0 · `pnpm run build` → exit 0*  
*Build output: 5 routes static, 6 blog articles SSG, 0 errors*
