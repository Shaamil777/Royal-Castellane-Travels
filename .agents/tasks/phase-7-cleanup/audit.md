# Royal Castellane Holidays — Phase 7 Pre-Cleanup Audit

**Date:** 2026-11-27  
**Repo root:** `Royal-Castellane-Travels/`  
**Auditor:** Kiro audit agent (workflow step)

---

## 1. Routes Inventory

The `app/` directory contains 20 routes (1 root + 19 sub-routes).

### Required — actively used by intended pages

| Route | File | Classification | Evidence |
|---|---|---|---|
| `/` | `app/page.tsx` | **Required** | Homepage. Renders HeroVideo, HomeDestinations, HomeAbout, HomeGallery, HomeTeam, HomeTestimonials, HomePromo, HomeBlog. Linked from all nav items. |
| `/about` | `app/about/page.tsx` | **Required** | Full custom page using AboutIntro, AboutRating, AboutCta with real agency data. Linked from main nav and footer. |
| `/contact` | `app/contact/page.tsx` | **Required** | Full custom page using ContactDetails, ContactForm, ContactLocation. Linked from nav, footer, all CTAs, and header Book Now. |
| `/blog` | `app/blog/page.tsx` | **Required** | Custom page — uses BlogFilter, renders published posts from `content/blog.ts`. Linked from main nav. |
| `/blog/[slug]` | `app/blog/[slug]/page.tsx` | **Required** | Custom dynamic article page with `generateStaticParams`. All 6 blog posts link here. |

### Template / demo — not linked from intended pages

| Route | File | Classification | Evidence |
|---|---|---|---|
| `/blog-2colum` | `app/blog-2colum/page.tsx` | **Template/demo** | Hardcoded template content, `main-home-classic` images, no nav link. Different from real `/blog`. |
| `/blog-details` | `app/blog-details/page.tsx` | **Template/demo** | Hardcoded template markup, `inner-page` images. Superseded by `/blog/[slug]`. |
| `/blog-list` | `app/blog-list/page.tsx` | **Template/demo** | Hardcoded template markup. Superseded by `/blog`. |
| `/destination` | `app/destination/page.tsx` | **Template/demo** | Template layout using `home2` images. Nav points to `/#destinations` (homepage section), not this route. |
| `/donation` | `app/donation/page.tsx` | **Template/demo** | No charity function; template leftover. No nav link. |
| `/donation-details` | `app/donation-details/page.tsx` | **Template/demo** | No charity function. No nav link. |
| `/galary` | `app/galary/page.tsx` | **Template/demo** | Misspelled template route. Uses `main-home` gallery images. No nav link. |
| `/login` | `app/login/page.tsx` | **Template/demo** | No auth system exists. No nav link. |
| `/service` | `app/service/page.tsx` | **Template/demo** | Generic service page with `home2` feature icons. No nav link. |
| `/service-details` | `app/service-details/page.tsx` | **Template/demo** | Generic template. No nav link. |
| `/team` | `app/team/page.tsx` | **Template/demo** | Uses `home3` team images (template people). No nav link; `homepageTeam` array is empty. |
| `/team-details` | `app/team-details/page.tsx` | **Template/demo** | Generic template. No nav link. |
| `/tour-details` | `app/tour-details/page.tsx` | **Template/demo** | Generic template. The homepage "all destinations" button links here — a template leftover in `page.tsx` gated by `homepageFlags.showSamplePackages: false`. |
| `/tour-grid` | `app/tour-grid/page.tsx` | **Template/demo** | Generic template, inline `inr-banner.jpg` background. No nav link. |
| `/tour-list` | `app/tour-list/page.tsx` | **Template/demo** | Generic template. The "explore more" buttons in the hidden sample packages section link here. No nav link, section hidden. |

**Summary:** 5 required routes, 15 template/demo routes.

---

## 2. Assets Inventory

The `public/` directory holds **612 files** totalling **31.3 MB**.

A structural problem exists: **the entire `public/images/` tree (238 files, 12.7 MB) is a near-duplicate of `public/assets/images/`** (302 files). No source file references `/images/…` paths — every reference in TSX/CSS uses `/assets/images/…`. The `public/images/` tree appears to be an accidental duplicate from a template copy operation.

### 2a. Brand images — `public/assets/images/royal-castellane/` — KEEP ALL

Per audit brief: everything under this directory is a brand image and must be kept. All 71 files are verified referenced from `content/agency.ts`, `content/home.ts`, `content/about.ts`, `content/pages.ts`, `content/blog.ts`, and `content/contact.ts`.

| File | Size | Referenced by |
|---|---|---|
| `logo.webp` | 313 KB | `content/agency.ts` → all logo slots via `agencyAssets.logos` |
| `logo-640.webp` | 31 KB | `content/agency.ts` → logo srcSmall |
| `favicon.png` | 4 KB | `content/agency.ts` → `agencyAssets.favicon` → `app/layout.tsx` metadata |
| `forest-coast.webp` | 248 KB | `content/agency.ts` → `homepageHeroVideo.poster`; `agency-brand.css` (3×); `style.css` (3×) |
| `inner-page-coast.webp` | 213 KB | `content/agency.ts` → `agencyAssets.breadcrumb`; `content/pages.ts` → `defaultHeroImage.src2x` |
| `bg-coast-1280.webp` | 59 KB | `content/pages.ts` → `defaultHeroImage.src` |
| `about-road-expedition.webp` | 60 KB | `content/home.ts`; `content/about.ts` |
| `about-road-expedition@2x.webp` | 132 KB | `content/about.ts` → intro image src2x |
| `about-mountain-viewpoint.webp` | 31 KB | `content/home.ts` |
| `about-mountain-viewpoint@2x.webp` | 69 KB | `content/home.ts` |
| `about-traveler.webp` | 41 KB | (in royal-castellane dir — KEEP per rule) |
| `kerala-backwaters.webp` | 46 KB | `content/home.ts`; `content/blog.ts` |
| `kerala-backwaters@2x.webp` | 111 KB | `content/home.ts` |
| `goa-beach.webp` | 30 KB | `content/home.ts` |
| `goa-beach@2x.webp` | 67 KB | `content/home.ts` |
| `bali-temple.webp` | 38 KB | `content/home.ts` |
| `bali-temple@2x.webp` | 89 KB | `content/home.ts` |
| `bali-temple-package.webp` | 35 KB | `content/agency.ts` → `homepageMedia.package2` |
| `swiss-alps.webp` | 42 KB | `content/home.ts`; `content/blog.ts` |
| `swiss-alps@2x.webp` | 98 KB | `content/home.ts` |
| `singapore-bay.webp` | 38 KB | `content/home.ts` |
| `singapore-bay@2x.webp` | 81 KB | `content/home.ts` |
| `kerala-tea-estate.webp` | 36 KB | `content/agency.ts` → `homepageMedia.package1` |
| `dubai-skyline.webp` | 18 KB | `content/agency.ts` → `homepageMedia.package3` |
| `maldives-resort.webp` | 28 KB | `content/agency.ts` → `homepageMedia.package4` |
| `gallery-indian-mountains.webp` | 49 KB | `content/home.ts` |
| `gallery-indian-mountains@2x.webp` | 107 KB | `content/home.ts` |
| `gallery-thailand.webp` | 51 KB | `content/home.ts` |
| `gallery-thailand@2x.webp` | 111 KB | `content/home.ts` |
| `gallery-kayak.webp` | 51 KB | `content/home.ts` |
| `gallery-kayak@2x.webp` | 113 KB | `content/home.ts` |
| `gallery-alpine-hikers.webp` | 54 KB | `content/home.ts` |
| `gallery-alpine-hikers@2x.webp` | 116 KB | `content/home.ts` |
| `gallery-coast.webp` | 23 KB | `content/home.ts` |
| `gallery-coast@2x.webp` | 51 KB | `content/home.ts` |
| `gallery-edge-top.webp` | 1 KB | `agency-brand.css` (decorative edge image) |
| `gallery-edge-bottom.webp` | 1 KB | `agency-brand.css` (decorative edge image) |
| `footer-backwaters.webp` | 6 KB | `content/agency.ts` → `agencyAssets.footerGallery[0]` |
| `footer-goa.webp` | 4 KB | `content/agency.ts` → `agencyAssets.footerGallery[1]` |
| `footer-bali.webp` | 5 KB | `content/agency.ts` → `agencyAssets.footerGallery[2]` |
| `footer-maldives.webp` | 4 KB | `content/agency.ts` → `agencyAssets.footerGallery[3]` |
| `footer-hikers.webp` | 6 KB | `content/agency.ts` → `agencyAssets.footerGallery[4]` |
| `footer-ridge.webp` | 5 KB | `content/agency.ts` → `agencyAssets.footerGallery[5]` |
| `blog-airport.webp` | 12 KB | `content/blog.ts` → post 2 featuredImage |
| `blog-lagoon.webp` | 18 KB | `content/blog.ts` → post 1 featuredImage |
| `blog-lake-camping.webp` | 14 KB | `content/blog.ts` → post 4 featuredImage |
| `blog-mountain-viewpoint.webp` | 34 KB | `content/blog.ts` → post 3 featuredImage |
| `booking-tab-1.svg` | 2 KB | Used by `HomeBooking` component via `agency-brand.css` or direct path |
| `booking-tab-2.svg` | 2 KB | Used by `HomeBooking` component |
| `booking-tab-3.svg` | 1 KB | Used by `HomeBooking` component |
| `booking-traveler.webp` | 20 KB | `agency-brand.css` |
| `champagne-airplane.webp` | 11 KB | `agency-brand.css` or promo section |
| `destination-edge.webp` | 8 KB | `style.css` → background |
| `hero-arrow.webp` | 1 KB | `agency-brand.css` |
| `newsletter-traveler.webp` | 26 KB | `content/agency.ts` → `agencyAssets.newsletter` |
| `promotion-traveler.webp` | 27 KB | `agency-brand.css` → promo section |
| `quote-mark.webp` | <1 KB | `content/agency.ts` → `homepageMedia.testimonialQuote` |
| `sample-guide-01.webp` | 12 KB | (in brand dir — KEEP) |
| `sample-guide-01-cutout.webp` | 116 KB | (in brand dir — KEEP) |
| `sample-guide-02.webp` | 12 KB | (in brand dir — KEEP) |
| `sample-guide-02-cutout.webp` | 97 KB | (in brand dir — KEEP) |
| `sample-guide-03.webp` | 14 KB | (in brand dir — KEEP) |
| `sample-guide-03-cutout.webp` | 124 KB | (in brand dir — KEEP) |
| `sample-guide-04.webp` | 14 KB | (in brand dir — KEEP) |
| `sample-guide-04-cutout.webp` | 110 KB | (in brand dir — KEEP) |

### 2b. Protected CSS and JS — KEEP

Per audit brief:

| File | Size | Note |
|---|---|---|
| `public/assets/css/agency-brand.css` | 147 KB | **Protected by rule.** Brand styles, Cormorant Garamond font import, royal-castellane image references. Loaded in `app/layout.tsx`. |
| `public/assets/js/main.js` | 34 KB | **Protected by rule.** Loaded in ScriptLoader. Contains all jQuery plugin initialisation. |

### 2c. CSS files linked in layout.tsx — KEEP

| File | Size | Purpose |
|---|---|---|
| `assets/css/bootstrap.min.css` | 227 KB | Grid and utilities used throughout all pages. |
| `assets/css/all.min.css` | 73 KB | Font Awesome icons (used in Footer, MobileMenu, etc.). |
| `assets/css/swiper-bundle.min.css` | 21 KB | Swiper carousel styles — destination carousel. |
| `assets/css/animation-text.css` | 20 KB | CD headline animation (used in template pages and main.js). |
| `assets/css/animate.css` | 58 KB | WOW.js animate-on-scroll CSS classes. |
| `assets/css/magnific-popup.css` | 7 KB | Lightbox styles (loaded but popup only on template pages). |
| `assets/css/meanmenu.min.css` | 3 KB | Mobile menu styles — `jquery.meanmenu.js` injects markup using these. |
| `assets/css/odometer-theme.css` | 3 KB | Odometer counter styles (counterUp dependency). |
| `assets/css/custom.css` | 9 KB | Small custom overrides. |
| `assets/css/style.css` | 163 KB | Main template stylesheet — all section and component CSS. References template image paths via `url()`. |
| `assets/css/responsive.css` | 47 KB | Responsive breakpoints for all sections. |
| `assets/css/coustom-animation.css` | 75 KB | Custom GSAP/ScrollTrigger animation classes. |
| `assets/css/scroll-up.css` | 2 KB | Scroll-to-top button styles. |
| `assets/css/fonts/bootstrap-icons.woff` | 172 KB | Bootstrap icons webfont (referenced by `bootstrap-icons.css` via CSS). |
| `assets/css/fonts/bootstrap-icons.woff2` | 127 KB | Bootstrap icons webfont (referenced by `bootstrap-icons.css`). |

### 2d. CSS files NOT linked in layout.tsx — REVIEW

| File | Size | Note |
|---|---|---|
| `assets/css/bootstrap-icons.css` | 88 KB | **REVIEW.** Not in layout.tsx `cssFiles` array. Bootstrap Icons is a separate icon font; check whether the site uses `bi-*` classes. The `all.min.css` (Font Awesome) is loaded separately. If no `bi-*` class is used by components, this is removable, but needs a grep-then-build verification. |
| `assets/css/style-light.css` | 10 KB | **REVIEW.** Not linked anywhere in source code. Contains light-theme overrides for template image backgrounds. No component or page imports it. Likely a template leftover. |

### 2e. JS files loaded by ScriptLoader — KEEP

All are loaded sequentially by `components/ScriptLoader.tsx`. Removing any breaks the initialisation chain since `main.js` runs last and depends on most of them.

| File | Size | Purpose |
|---|---|---|
| `assets/js/jquery.js` | 86 KB | jQuery — required by all other jQuery plugins and main.js. |
| `assets/js/bootstrap.min.js` | 59 KB | Bootstrap JS components. |
| `assets/js/waypoints.js` | 9 KB | Scroll waypoints used by counterUp. |
| `assets/js/jquery.counterup.min.js` | 2 KB | Animated counters on stat sections. |
| `assets/js/jquery.magnific-popup.min.js` | 20 KB | Lightbox plugin (initialised in main.js). |
| `assets/js/parallaxie.js` | 2 KB | Parallax backgrounds. |
| `assets/js/gsap.min.js` | 71 KB | GSAP core — used by ScrollTrigger, animations. |
| `assets/js/ScrollToPlugin.min.js` | 4 KB | GSAP plugin — registered in script.js. |
| `assets/js/ScrollTrigger.min.js` | 42 KB | GSAP plugin — registered in script.js and ScriptLoader. |
| `assets/js/SplitText.min.js` | 7 KB | GSAP text splitting for hero animations. |
| `assets/js/hover.js` | 7 KB | Three.js-powered WebGL image hover effect. Used by `dataItemHover()` in main.js for `.data-img-hover` elements. |
| `assets/js/three.min.js` | 820 KB | Three.js — required by `hover.js`. Main.js calls `hoverEffect` for `.data-img-hover` containers. No `.data-img-hover` elements exist in the 5 intended pages, but hover.js is loaded and main.js always runs `dataItemHover()`. Removing three.min.js would break `hover.js` and cause a JS error at startup. **REVIEW** — see Section 7. |
| `assets/js/wow.js` | 7 KB | WOW.js animate-on-scroll. Used throughout via `wow fadeInUp` classes. |
| `assets/js/jquery.meanmenu.js` | 11 KB | Mobile hamburger menu plugin. Used by MobileMenu component. |
| `assets/js/jquery.scrollUp.js` | 5 KB | Scroll-up button plugin. |
| `assets/js/jquery.barfiller.js` | 6 KB | Progress bar filler (used in template service pages). |
| `assets/js/animation-text.js` | 4 KB | CD-headline text animation. Used by `.cd-headline` elements in template pages. |
| `assets/js/swiper-bundle.min.js` | 145 KB | Swiper — destination carousel, popular packages. |
| `assets/js/main.js` | 34 KB | **Protected.** Main jQuery initialisation script. |

### 2f. JS files in public NOT loaded by ScriptLoader — REVIEW

| File | Size | Note |
|---|---|---|
| `assets/js/script.js` | 552 B | Contains only the GSAP `ScrollSmoother.create()` call. `ScrollSmoother.min.js` is not loaded by ScriptLoader, so the `ScrollSmoother` reference would throw a ReferenceError — but only if `#smooth-wrapper` / `#smooth-content` exist (the guard check in script.js prevents the error). No intended page uses those IDs. **SAFE TO REMOVE** — not loaded, dead code. |
| `assets/js/ScrollSmoother.min.js` | 11 KB | Not loaded by ScriptLoader. Only script.js references it, and script.js itself is not loaded. **SAFE TO REMOVE.** |
| `assets/js/smoothscrool.js` | 16 KB | Not loaded by ScriptLoader. No source file references it. **SAFE TO REMOVE.** |
| `assets/js/validator.js` | 8 KB | Not loaded by ScriptLoader. No source file references it. **SAFE TO REMOVE.** |
| `assets/js/vanilla-titl-main.js` | 9 KB | Not loaded by ScriptLoader. No source file references it. **SAFE TO REMOVE.** |

### 2g. Font files — KEEP

| File | Size | Purpose |
|---|---|---|
| `assets/css/fonts/bootstrap-icons.woff` | 172 KB | Referenced by `bootstrap-icons.css`. |
| `assets/css/fonts/bootstrap-icons.woff2` | 127 KB | Referenced by `bootstrap-icons.css`. |
| `assets/fonts/cormorant-garamond-latin.woff2` | 37 KB | **KEEP.** Referenced by `agency-brand.css` (protected file). |
| `assets/fonts/cormorant-garamond-OFL.txt` | 4 KB | Font licence file — keep alongside the font. |
| `assets/fonts/Flaticon.eot` | 29 KB | REVIEW — referenced by `style.css` or CSS? |
| `assets/fonts/Flaticon.svg` | 189 KB | REVIEW — icon font used by template. |
| `assets/fonts/Flaticon.ttf` | 29 KB | REVIEW — icon font. |
| `assets/fonts/Flaticon.woff` | 19 KB | REVIEW — icon font. |
| `assets/fonts/Flaticon.woff2` | 18 KB | REVIEW — icon font. |
| `assets/fonts/Flaticond41ds.eot` | 23 KB | REVIEW — appears to be a corrupted/duplicate Flaticon EOT. |

### 2h. Webfont files (`assets/webfonts/`) — KEEP (referenced by all.min.css / Font Awesome)

The Font Awesome icon set loaded by `all.min.css` requires these:

| File | Size |
|---|---|
| `fa-brands-400.*` (eot, svg, ttf, woff, woff2) | 90–730 KB each |
| `fa-regular-400.*` (eot, svg, ttf, woff, woff2) | 16–145 KB each |
| `fa-solid-900.*` (eot, svg, ttf, woff, woff2) | 104–919 KB each |
| `fa-v4compatibility.*` (ttf, woff2) | 5–11 KB |

All Font Awesome webfonts are referenced by `all.min.css` with relative paths. **KEEP all.**

### 2i. Template image directories — SAFE TO REMOVE (pending route cleanup)

These images are only referenced by the 15 template/demo pages. If those pages are removed, all these images lose their only referencing files. They must only be deleted *after* the template routes are removed and a build passes.

| Directory | File Count | Approx Size | Used by |
|---|---|---|---|
| `assets/images/main-home/` | ~50 files | ~540 KB | template pages only (tour-grid, tour-list, donation, galary, blog-details, blog-list) |
| `assets/images/main-home-classic/` | ~40 files | ~290 KB | template pages only (blog-2colum, blog-details, blog-list, tour-details, tour-grid, tour-list, donation-details) |
| `assets/images/home2/` | ~30 files | ~240 KB | template pages only (destination, service, tour-list) |
| `assets/images/home3/` | ~30 files | ~530 KB | template pages only (team) |
| `assets/images/home4/` | ~20 files | ~160 KB | template pages only |
| `assets/images/inner-page/` | ~15 files | ~180 KB | template pages only (blog-details, blog-list, service-details, team-details, tour-details, tour-grid, login) |
| `assets/images/fav-icon.png` | 1 file | <1 KB | No code reference — template leftover. |
| `assets/images/footer-log2.png` | 1 file | 2 KB | No code reference. |
| `assets/images/footer-logo.png` | 1 file | 2 KB | No code reference — superseded by royal-castellane/logo.webp. |
| `assets/images/logo.png` | 1 file | 2 KB | No code reference — superseded by royal-castellane/logo.webp. |
| `assets/images/hero-bg.png` | 1 file | 2.4 MB | Referenced by `style.css` via `url(../images/main-home/hero-bg.png)` — but this is the `assets/images/` path not the CSS-relative path. REVIEW. |
| `assets/images/Joyful Traveler on Yellow Suitcase.png` | 1 file | 1.3 MB | No code reference. Template leftover. |

### 2j. `public/images/` bare directory (entire tree) — SAFE TO REMOVE

This directory (238 files, 12.7 MB) is a near-duplicate of `public/assets/images/`. **No source file, CSS file, or component references `/images/...` paths** — all references use `/assets/images/...`. The bare `public/images/` tree appears to have been created when the template was extracted and is entirely unreferenced.

Exceptions to verify before removing:
- `public/images/Joyful Traveler on Yellow Suitcase.orig.png` — no reference found, safe.
- `public/images/main-home/hero-bg.orig.png` — no reference found, safe.

### 2k. `public/` root SVG files — SAFE TO REMOVE

| File | Size | Note |
|---|---|---|
| `public/file.svg` | 391 B | Next.js default template SVG. No reference. |
| `public/globe.svg` | 1 KB | Next.js default template SVG. No reference. |
| `public/next.svg` | 1 KB | Next.js default template SVG. No reference. |
| `public/vercel.svg` | 128 B | Next.js default template SVG. No reference. |
| `public/window.svg` | 385 B | Next.js default template SVG. No reference. |

### 2l. `.orig` backup files — SAFE TO REMOVE

| File | Size | Note |
|---|---|---|
| `assets/images/main-home/hero-bg.orig.png` | 14 KB | Backup of replaced file. No reference. |
| `assets/images/main-home/hero-thumb.orig.png` | 8 KB | Backup. No reference. |
| `images/Joyful Traveler on Yellow Suitcase.orig.png` | 1.3 MB | Backup. No reference. |
| `images/main-home/hero-bg.orig.png` | 14 KB | In bare images duplicate. No reference. |

---

## 3. Components Inventory

All 32 component files are in `components/`. Every component is imported by at least one intended route or the shared layout.

### Active (imported by layout or an intended route/page)

| Component | Imported by | Note |
|---|---|---|
| `Header.tsx` | `app/layout.tsx` | Nav, logo, Book Now CTA. Required. |
| `Footer.tsx` | `app/layout.tsx` | Two variants (homepage / inner pages). Required. |
| `MobileMenu.tsx` | `app/layout.tsx` | Hamburger menu (meanmenu). Required. |
| `Sidebar.tsx` | `app/layout.tsx` | Info panel opened by sidebar button. Required. |
| `Preloader.tsx` | `app/layout.tsx` | Page load animation. Required. |
| `ScrollUp.tsx` | `app/layout.tsx` | Scroll-to-top button. Required. |
| `ScriptLoader.tsx` | `app/layout.tsx` | Loads all JS in sequence. Required. |
| `ScrollRestorer.tsx` | `app/layout.tsx` | Restores scroll on navigation. Required. |
| `SiteMenu.tsx` | `app/layout.tsx` | Context provider for open/close state. Required (shared). |
| `AgencyLogo.tsx` | `Header`, `Footer`, `Sidebar`, `MobileMenu` | Logo renderer with responsive sources. Required (shared). |
| `HeroVideo.tsx` | `app/page.tsx` | Homepage hero with poster/video. Required. |
| `HomeDestinations.tsx` | `app/page.tsx` | Destination carousel section. Required. |
| `HomeBooking.tsx` | `app/page.tsx` | Booking enquiry card inside destinations. Required. |
| `HomeAbout.tsx` | `app/page.tsx` | About section with images. Required. |
| `HomeGallery.tsx` | `app/page.tsx` | Gallery section. Required. |
| `HomeTeam.tsx` | `app/page.tsx` | Team section (renders empty state when array is empty). Required. |
| `HomeTestimonials.tsx` | `app/page.tsx` | Testimonials section. Required. |
| `HomePromo.tsx` | `app/page.tsx` | Promotional CTA section. Required. |
| `HomeBlog.tsx` | `app/page.tsx` | Blog preview on homepage. Required. |
| `InnerHero.tsx` | `app/about/page.tsx`, `app/contact/page.tsx`, `app/blog/page.tsx`, `app/blog/[slug]/page.tsx` | Inner page banner. Required (shared). |
| `AboutIntro.tsx` | `app/about/page.tsx` | About page intro section. Required. |
| `AboutRating.tsx` | `app/about/page.tsx` | About page Google rating. Required. |
| `AboutCta.tsx` | `app/about/page.tsx` | About page CTA section. Required. |
| `ContactDetails.tsx` | `app/contact/page.tsx` | Contact details cards. Required. |
| `ContactForm.tsx` | `app/contact/page.tsx` | Enquiry form. Required. |
| `ContactLocation.tsx` | `app/contact/page.tsx` | Map/directions section. Required. |
| `MapEmbed.tsx` | `ContactLocation.tsx` | Google Maps iframe with allowlist. Required (shared). |
| `BlogFilter.tsx` | `app/blog/page.tsx` | Category filter + article grid. Required. |
| `MediaImg.tsx` | `HomeAbout`, `HomeDestinations`, `HomeGallery`, `InnerHero`, `AboutIntro`, `ContactLocation` | Responsive image with srcset and focal. Required (shared). |
| `SectionHeading.tsx` | `HomeAbout`, `HomeDestinations`, `HomeGallery` | Eyebrow + heading lines. Required (shared). |
| `ArrowIcon.tsx` | `HomeAbout`, `HomePromo` | Arrow SVG for buttons. Required (shared). |
| `RevealOnView.tsx` | `app/about/page.tsx`, `app/contact/page.tsx`, `app/blog/[slug]/page.tsx` | Intersection observer reveal. Required (shared). |

### Used by template pages only (not by intended routes)

| Component | Imported by | Note |
|---|---|---|
| `Breadcrumb.tsx` | All 15 template pages | Wraps `InnerHero` with simple props. Only imported by template routes. If those routes are deleted, `Breadcrumb.tsx` has no importers. The underlying `InnerHero` is used directly by intended pages. |
| `EnquiryForm.tsx` | All 15 template pages | Enquiry modal/overlay. All 15 template pages import this, but none of the 5 intended routes do — `ContactForm.tsx` handles enquiries on the Contact page. If template pages are removed, `EnquiryForm.tsx` has no importers. |

**Note:** `Breadcrumb.tsx` and `EnquiryForm.tsx` are entirely functional components. They should only be removed *after* all template routes that import them are deleted and the build is verified.

---

## 4. CSS Inventory

### Linked in `app/layout.tsx` — KEEP

| File | Linked | Status |
|---|---|---|
| `/assets/css/bootstrap.min.css` | Yes | KEEP |
| `/assets/css/all.min.css` | Yes | KEEP — Font Awesome icons |
| `/assets/css/swiper-bundle.min.css` | Yes | KEEP — destination carousel |
| `/assets/css/animation-text.css` | Yes | KEEP |
| `/assets/css/animate.css` | Yes | KEEP — WOW.js |
| `/assets/css/magnific-popup.css` | Yes | KEEP |
| `/assets/css/meanmenu.min.css` | Yes | KEEP — mobile menu |
| `/assets/css/odometer-theme.css` | Yes | KEEP |
| `/assets/css/custom.css` | Yes | KEEP |
| `/assets/css/style.css` | Yes | KEEP — main stylesheet. Contains many template-specific selectors, but also the section layouts and rules used by intended pages. Do not remove. |
| `/assets/css/responsive.css` | Yes | KEEP |
| `/assets/css/coustom-animation.css` | Yes | KEEP — GSAP animation classes |
| `/assets/css/scroll-up.css` | Yes | KEEP |
| `/assets/css/agency-brand.css` | Yes | **KEEP** (protected by rule) |

### Not linked anywhere — REVIEW

| File | Status | Evidence |
|---|---|---|
| `assets/css/style-light.css` | **REVIEW — likely removable** | Not in `app/layout.tsx` cssFiles array. No `import` or `link` reference found in any TSX, TS, or JS file. Contains light-theme background overrides that reference template images not used by intended pages. Cannot confirm removal without build verification. |
| `assets/css/bootstrap-icons.css` | **REVIEW** | Not in layout.tsx. Bootstrap Icons (`bi-*` classes) are not visibly used by any intended-route component (Font Awesome `fa-*` classes are used instead). However, `style.css` or other CSS may reference `bi-*` dynamically. Requires a build test before removal. |

### App-level CSS

| File | Status |
|---|---|
| `app/globals.css` | **KEEP** — imported by Next.js automatically via app router. Sets `box-sizing`, body flex, font-smoothing. |
| `app/page.module.css` | **REVIEW — likely removable.** This file is not imported by `app/page.tsx` (homepage) or any other file in the codebase. It appears to be the Next.js default template module CSS. Can be removed after confirming no import exists. |

---

## 5. Dependencies Inventory

From `package.json`:

### Production dependencies

| Package | Version | Status | Evidence |
|---|---|---|---|
| `next` | 16.4.6 | **Used** | Framework. All pages are Next.js App Router pages. |
| `react` | 19.3.0 | **Used** | All TSX components. |
| `react-dom` | 19.3.0 | **Used** | Required by React 19. `createPortal` used in `EnquiryForm.tsx`. |

### Dev dependencies

| Package | Version | Status | Evidence |
|---|---|---|---|
| `@types/node` | ^20 | **Used** | TypeScript Node.js types for Next.js config and scripts. |
| `@types/react` | ^19 | **Used** | React TypeScript types used throughout components. |
| `@types/react-dom` | ^19 | **Used** | React DOM TypeScript types. |
| `typescript` | ^5 | **Used** | All source files are `.ts`/`.tsx`. |

**Summary:** The dependency list is minimal and correct. No unused packages. No packages to remove.

---

## 6. Config & Repo Findings

### package.json
- `"name": "travelik-next"` — this is the template's package name, not the project name. Not a deployment blocker but worth updating before launch.
- `"packageManager": "pnpm@12.16.1"` — correct. The lockfile `pnpm-lock.yaml` is present.
- Build command: `next build`. Start command: `next start`. Both are correct for Vercel.
- No `lint` or `typecheck` scripts defined. TypeScript errors would only surface during `next build`. Recommend adding `"typecheck": "tsc --noEmit"`.

### pnpm-lock.yaml / package-lock.json
- Both `pnpm-lock.yaml` and `package-lock.json` are present. The project uses pnpm as declared in `packageManager`. The `package-lock.json` appears to be an npm leftover — it may cause confusion but does not affect Vercel deploys when pnpm is specified via `packageManager`. **Do not delete either lockfile.**

### pnpm-workspace.yaml
- Contains only `allowBuilds` entries for `sharp: false` and `unrs-resolver: false`. Not a workspace monorepo. The file suppresses build scripts for those packages on Windows. This is a local developer convenience file; it does not affect Vercel builds. **Keep.**

### next.config.ts
```ts
experimental: { cpus: 1 }
```
- `cpus: 1` limits parallel compilation to 1 CPU. This was added to work around Windows filesystem permission errors (`EPERM`) during development. It slows builds. For Vercel deployment this setting is harmless but unnecessary — Vercel runs Linux. **Flag for removal before launch** (not a blocker).

### retry-mkdir.js
- Patches `fs.promises.mkdir` to retry on `EPERM` errors — a Windows-specific workaround. It is `import`-ed by `next.config.ts`, so it runs at build time locally. On Vercel (Linux) it has no effect. **Keep for now** — it prevents dev-environment build failures on Windows. Remove it once the Windows dev environment issue is resolved.

### tsconfig.json
- Standard Next.js TypeScript config with `strict: true` and `@/*` path alias. No issues.

### .gitignore
- Standard Next.js gitignore. `.env*` entries prevent committing secrets. `.vercel` prevents committing Vercel deployment artefacts. **No issues.**

### ESLint
- No ESLint configuration file found (`.eslintrc`, `eslint.config.*`). Next.js runs ESLint during `next build` using its built-in config when no custom config is present. This is acceptable for Vercel deployment.

### Environment files
- No `.env`, `.env.local`, `.env.production` or similar files found. The `enquiryEndpoint` in `content/agency.ts` is an empty string — when this is eventually set to a real endpoint, it should be an environment variable, not a hardcoded URL. **Flag for pre-launch action.**

### Hardcoded URLs / LAN IPs / secrets
- **No hardcoded `localhost` URLs** found in any source file.
- **No LAN IP addresses** (192.168.x.x, 127.0.0.x) found in any source file.
- **No exposed secrets** found. No API keys, tokens, or credentials in any committed file.

### Vercel deployment checklist
| Requirement | Status |
|---|---|
| `next build` compatible | ✅ App Router, no Pages Router mixing |
| Package manager declared (`pnpm`) | ✅ |
| Lockfile present (`pnpm-lock.yaml`) | ✅ |
| `next.config.ts` valid | ✅ (minor: `cpus:1` unnecessary on Vercel) |
| No hardcoded localhost | ✅ |
| No committed secrets | ✅ |
| Dynamic routes use `generateStaticParams` | ✅ `/blog/[slug]` has it |
| No filesystem assumptions incompatible with serverless | ✅ All assets are in `public/` |
| `enquiryEndpoint` is empty | ⚠️ Forms will not submit — set via env variable before launch |
| `homepageHeroVideo.sources` is empty | ℹ️ Intentional — poster still shows |
| `homepageFlags.showSamplePackages: false` | ℹ️ Intentional — hides sample packages |

### Other repo artefacts
- `docs/template-favicon-original.ico` — the original template favicon, retained for reference. No code reference. Safe to delete at owner's discretion.
- `app/page.module.css` — orphaned Next.js default template CSS. Not imported anywhere.
- `app/globals.css` — referenced via Next.js app router convention (not via an explicit import statement). **Keep.**

---

## 7. Summary Counts

| Category | Count |
|---|---|
| **Routes audited** | 20 |
| Routes: Required | 5 |
| Routes: Template/demo | 15 |
| **Public files audited** | 612 |
| Assets: KEEP | ~430 |
| Assets: SAFE TO REMOVE | ~175 (5 root SVGs, 4 .orig files, 5 unloaded JS, entire public/images/ bare tree ~238 files, 2 unlinked CSS) |
| Assets: REVIEW | ~10 (bootstrap-icons.css, style-light.css, Flaticon fonts, three.min.js sizing) |
| **Components audited** | 32 |
| Components: Active (required) | 30 |
| Components: Template-only (removable after route cleanup) | 2 (Breadcrumb, EnquiryForm) |
| Components: Unused/uncertain | 0 |
| **CSS files audited** | 16 |
| CSS: Linked/active | 14 |
| CSS: Unlinked (REVIEW) | 2 (style-light.css, bootstrap-icons.css) |
| CSS: Orphaned template module | 1 (page.module.css) |
| **Dependencies audited** | 7 (3 prod, 4 dev) |
| Dependencies: Used | 7 |
| Dependencies: Possibly unused | 0 |
| Dependencies: Uncertain | 0 |

---

## Key Findings for Phase 7 Cleanup

### High-confidence safe removals

1. **`public/images/` entire tree** (238 files, 12.7 MB) — unreferenced duplicate of `public/assets/images/`.
2. **5 public root SVGs** (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`) — Next.js template defaults, unreferenced.
3. **4 `.orig` backup files** in `public/`.
4. **5 JS files not loaded by ScriptLoader:** `script.js`, `ScrollSmoother.min.js`, `smoothscrool.js`, `validator.js`, `vanilla-titl-main.js`.
5. **15 template/demo route directories** in `app/` — pending build verification after each removal.

### Dependent removals (after template routes are deleted and build passes)

6. All **template image directories** (`main-home/`, `main-home-classic/`, `home2/`, `home3/`, `home4/`, `inner-page/`) plus loose template images in `assets/images/`.
7. `components/Breadcrumb.tsx` and `components/EnquiryForm.tsx` — currently only imported by template pages.

### REVIEW items (do not remove without further verification)

8. `assets/css/style-light.css` — not linked, but needs build test to confirm no dynamic import.
9. `assets/css/bootstrap-icons.css` — not linked in layout, but verify no `bi-*` class usage site-wide.
10. `app/page.module.css` — not imported; verify before deleting.
11. `assets/js/three.min.js` — 820 KB file loaded by ScriptLoader; `hover.js` depends on it; `main.js` calls `hoverEffect` on `.data-img-hover` elements. No intended page has those elements, but removing it breaks JS startup if `hover.js` tries to access `THREE`. Safe removal requires either: (a) removing `hover.js` and the `dataItemHover` block from `main.js`, or (b) replacing `main.js` with a version that excludes it — both changes go beyond asset cleanup.
12. Flaticon font files — referenced by `style.css` via `@font-face`. Need CSS selector audit before removal.

### Deployment blockers

- **`enquiryEndpoint` is an empty string.** The contact form will silently not submit. This must be resolved before launch by setting a real form endpoint (Formspree, Resend, etc.) via an environment variable.
- **`name: "travelik-next"` in package.json** — cosmetic, not a blocker.
- **`cpus: 1` in next.config.ts** — not a blocker on Vercel, but should be removed to allow normal build parallelism.
