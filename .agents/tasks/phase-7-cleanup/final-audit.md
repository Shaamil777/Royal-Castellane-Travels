# Royal Castellane Holidays — Final Pre-Deployment Audit Report

**Date:** 2025-07-07  
**Repo:** `C:\Users\pro\OneDrive\Desktop\Royal_castellane_travels\Royal-Castellane-Travels`  
**Branch:** `main` (ahead of `origin/main` by 13 commits, not yet pushed)  
**Next.js:** 16.4.6 (Turbopack)  
**Package manager:** pnpm 12.16.1

---

## A. Route Inventory

### Route definitions (5 app routes + 1 system route)

| Route | Type | URL(s) generated |
|-------|------|-----------------|
| `app/page.tsx` | Static (`○`) | `/` |
| `app/about/page.tsx` | Static (`○`) | `/about` |
| `app/blog/page.tsx` | Static (`○`) | `/blog` |
| `app/blog/[slug]/page.tsx` | SSG (`●`) | 6 URLs via `generateStaticParams` |
| `app/contact/page.tsx` | Static (`○`) | `/contact` |
| `/_not-found` | Static (`○`) | `/_not-found` (Next.js built-in) |

There is **no custom `not-found.tsx`** at the app root. Next.js provides its default `/_not-found` page. Any unknown URL returns the framework's default 404.

### Blog article slugs (all 6 generated correctly)

The build output confirms 13 total pages: 7 static + 6 SSG blog articles.

| # | Slug | Status |
|---|------|--------|
| 1 | `life-on-the-kerala-backwaters` | ✅ published, generated |
| 2 | `planning-your-first-international-journey` | ✅ published, generated |
| 3 | `mountain-escapes-for-those-who-need-altitude` | ✅ published, generated |
| 4 | `the-case-for-slow-travel` | ✅ published, generated |
| 5 | `ten-habits-of-travellers-who-stay-calm` | ✅ published, generated |
| 6 | `travelling-with-less-impact` | ✅ published, generated |

**Build output:**
```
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
```

**No destinations route exists.** The nav item labelled "Destinations" links to `/#destinations` (a hash anchor on the homepage). There is no `/destinations` page. This is intentional and correct.

---

## B. Blog Verification

### Blog listing (`/blog`)
- Renders all 6 published posts via `getPublishedPosts()` (sorted newest-first).
- Passes posts to `BlogFilter` (client component) for category filtering.
- If `posts.length === 0`, shows a "No articles published yet" empty state.
- SEO metadata set via `export const metadata`.

### Dynamic article route (`/blog/[slug]`)

**`generateStaticParams`:** Calls `getPublishedPosts().map(post => ({ slug: post.slug }))` — all 6 published posts exported. ✅

**Unknown slug handling:** `getPostBySlug(slug)` returns `undefined` for unrecognised slugs; the page immediately calls `notFound()`. ✅

**Draft handling:** `getPublishedPosts()` filters to `status === "published"` only. Draft posts never appear in `generateStaticParams` or in the slug lookup. ✅

**Metadata generation:** `generateMetadata` checks for `post.seoTitle`/`seoDescription` before falling back to `post.title`/`post.excerpt`. All 6 articles have `seoTitle` and `seoDescription` set. ✅

**Related articles:** Same-category posts fill to 3; if fewer exist, other-category posts supplement. The current article is excluded. With 6 articles spread across 6 categories, most articles will show 2 same-category + 1 other (or similar). No crash risk. ✅

**Article images:** All 6 `featuredImage.src` values resolve to files confirmed present in `public/assets/images/royal-castellane/`:
- `blog-lagoon.webp` ✅
- `blog-airport.webp` ✅
- `blog-mountain-viewpoint.webp` ✅
- `blog-lake-camping.webp` ✅
- `kerala-backwaters.webp` ✅
- `swiss-alps.webp` ✅

**Back-to-blog navigation:** `<Link href="/blog">` in article header. ✅

**CTA link:** `<Link href="/contact">` at bottom of every article. ✅

**Breadcrumbs:** Home → Blog → Article title. All three hrefs are valid routes (`/`, `/blog`, current page). ✅

---

## C. Internal Link Audit

### Navigation links (all valid)

| Component | Link | Destination |
|-----------|------|-------------|
| `content/site.ts` mainNav | `/` | Home ✅ |
| `content/site.ts` mainNav | `/about` | About ✅ |
| `content/site.ts` mainNav | `/#destinations` | Homepage section anchor ✅ |
| `content/site.ts` mainNav | `/blog` | Blog listing ✅ |
| `content/site.ts` mainNav | `/contact` | Contact ✅ |
| `content/site.ts` headerCta | `/contact` | Contact ✅ |
| `content/home.ts` destinations items | `/contact` | Contact ✅ |
| `content/home.ts` hero CTA | `/contact` | Contact ✅ |
| `content/home.ts` about CTA | `/about` | About ✅ |
| `app/blog/[slug]/page.tsx` back link | `/blog` | Blog listing ✅ |
| `app/blog/[slug]/page.tsx` CTA | `/contact` | Contact ✅ |
| `app/blog/[slug]/page.tsx` related cards | `/blog/${post.slug}` | Valid slugs ✅ |
| `components/Sidebar.tsx` | `/contact` via headerCta | Contact ✅ |
| `components/InnerHero.tsx` breadcrumbs | `/` | Home ✅ |

### ⚠️ DEAD CODE: Links to deleted routes in `app/page.tsx`

Lines 106, 153, 200, 247, 294: `<Link href="/tour-list">explore more</Link>`  
Line 312: `<Link href="/tour-details">all destinations</Link>`

**These links are only rendered when `homepageFlags.showSamplePackages === true`.** That flag is explicitly set to `false` in `content/agency.ts` (line 68). The dead-code block is wrapped in `{homepageFlags.showSamplePackages && (...)}`. **These links are never rendered to visitors.** The routes `/tour-list` and `/tour-details` do not exist — if the flag were ever turned on, those links would result in 404s.

**Risk at current deployment:** None (flag is false). The links remain in source as a maintenance hazard.

### No other broken links found

No links to: `/donation`, `/team`, `/tour-grid`, `/service`, `/service-details`, `/galary`, `/login`, `/blog-2colum`, `/blog-details`, `/blog-list`, `/destination`, `/donation-details`, `/team-details`.

No `localhost`, `127.0.0.1`, or `192.168.x.x` URLs anywhere in app, component, content, or public CSS files.

---

## D. Asset Integrity

### Brand image directory

`public/assets/images/royal-castellane/` exists and contains **66 files** including all required brand assets:
- Logo: `logo.webp`, `logo-640.webp` ✅
- Favicon: `favicon.png` ✅
- Hero/about images, gallery images, destination images, blog images, footer gallery images — all present ✅
- `@2x.webp` high-DPI variants present for all images that need them ✅

### Deleted template directories — confirmed absent

| Path | Status |
|------|--------|
| `public/images/` | ABSENT ✅ |
| `public/assets/images/main-home/` | ABSENT ✅ |
| `public/assets/images/main-home-classic/` | ABSENT ✅ |
| `public/assets/images/home2/` | ABSENT ✅ |
| `public/assets/images/home3/` | ABSENT ✅ |
| `public/assets/images/home4/` | ABSENT ✅ |
| `public/assets/images/inner-page/` | ABSENT ✅ |

### Next.js default SVGs — confirmed absent from public/

`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg` — all absent ✅

### ⚠️ Stale background-image references in `style.css`

`public/assets/css/style.css` contains **29 `background: url(../images/main-home/...)` and similar** CSS rules pointing to deleted template image directories (`main-home/`, `main-home-classic/`, `home2/`, `home3/`, `home4/`). Examples:

- Line 774: `background: url(../images/main-home/hero-bg.png)`
- Line 935: `background: url(../images/main-home-classic/hero-bg.png)`
- Lines 1094–1102: `background: url(../images/home2/...)`

**Impact assessment:** `style.css` is loaded globally. These rules only fire when their associated CSS selectors are matched. The HTML selectors they target (e.g., `.creative-home-one`, `.classic-home-one`, `.home2-section`, `.home3-slider`) are from the deleted template routes and are **never emitted by any active page or component**. The browser will make failed requests for these backgrounds only if the matching elements exist in the DOM — which they do not in this application.

However, if a browser preloads stylesheets eagerly it might attempt to fetch these URLs for matched rules. In practice, browsers only fetch CSS background images when the selector is matched and the element is in the layout. **At current deployment this produces no visible broken images**, but it generates dead CSS weight (~29 rules) and would produce 404 errors in browser DevTools for any visitor who somehow triggers those selectors.

`style-light.css` also contains such references (17 rules) but **is not loaded** — it appears nowhere in `app/layout.tsx`'s cssFiles array.

**Recommendation (non-blocking):** These rules can be removed post-launch in a CSS cleanup pass. They do not affect the user experience but add noise to network requests in DevTools.

---

## E. Environment Variables & Contact Form

### Variables defined in `.env.example`

```
NEXT_PUBLIC_ENQUIRY_ENDPOINT=   # contact form endpoint (Formspree, Resend, etc.)
NEXT_PUBLIC_MAP_EMBED_URL=      # Google Maps embed URL (optional)
```

Both are `NEXT_PUBLIC_` and therefore client-safe — they are not secret values. No backend secrets are present.

### Contact form behaviour by endpoint state

**When `NEXT_PUBLIC_ENQUIRY_ENDPOINT` is empty (current state):**
- `isEndpointConfigured("")` returns `false` (`lib/enquiry.ts`, line 23)
- The form renders normally with all fields
- An offline notice is shown below the form fields: "Online enquiries are not connected yet. To enquire, call [phone]."
- On submit, validation runs client-side. If validation passes, the form checks `connected === false` and sets status to `unavailable` without touching the network
- The status panel shows the `content.status.unavailableTitle` + `content.status.unavailableText` message along with the phone number link
- **Nothing is sent, stored, or logged.** The user is informed and given the phone alternative. ✅

**When `NEXT_PUBLIC_ENQUIRY_ENDPOINT` is configured:**
- `isEndpointConfigured` returns `true`
- Offline notice disappears
- On submit, `submitEnquiry` POSTs `FormData` to the endpoint with `Accept: application/json`
- Returns `"sent"` on `response.ok`, `"failed"` otherwise
- Error state shows the failed message with phone fallback

### `.env` file git tracking

`.gitignore` rule `.env*` matches all `.env` variants. Confirmed by `git ls-files | grep .env` returning empty — no `.env` file is tracked. `.env.example` is the only env-related file in the repo. ✅

### What must be configured in Vercel before launch

| Variable | Required | Notes |
|----------|----------|-------|
| `NEXT_PUBLIC_ENQUIRY_ENDPOINT` | **For contact form to work** | Without it the form shows the phone fallback. Set to a Formspree, Resend, or EmailJS endpoint URL. The site deploys and works without it. |
| `NEXT_PUBLIC_MAP_EMBED_URL` | Optional | Leave empty to show the photo fallback instead of the map embed. |

No other environment variables are required. The site is fully deployable without either variable.

---

## F. Build Results

### TypeScript check

`npx tsc --noEmit` completed with **exit code 0, no output** — no type errors. ✅

### Production build (`pnpm run build`)

```
▲ Next.js 16.4.6 (Turbopack)
✓ Running next.config.ts took 174ms
✓ Compiled successfully in 1518ms
  Running TypeScript ...
  Finished TypeScript in 5.9s ...
✓ Collecting page data using 7 workers in 5.4s
✓ Generating static pages using 7 workers (13/13) in 2.4s
✓ Finalizing page optimization in 69ms
```

**Result:** Clean build, **zero errors, zero warnings**. All 13 pages generated successfully.

**Route count:** 13 total (7 static + 6 SSG blog articles).

**Build mode:** Turbopack. All pages prerendered as static content or SSG. No server-side rendering (`getServerSideProps`, `export const dynamic = 'force-dynamic'`) is used — the entire site is statically exportable.

---

## G. Vercel Configuration

### next.config.ts

```typescript
import "./retry-mkdir.js";
import type { NextConfig } from "next";
const nextConfig: NextConfig = { /* config options here */ };
export default nextConfig;
```

The config is minimal — no `output: 'export'`, no custom headers, no redirects, no image domains. This is correct for Vercel deployment: Vercel handles all of these natively. The `import "./retry-mkdir.js"` call runs at build time for local dev tooling purposes.

**No `output: 'export'` is set**, which is correct — it allows the `/_not-found` page and standard Vercel serving behaviour. If set to `'export'`, Vercel would serve from a static folder and lose some routing features.

### package.json

- **Name:** `royal-castellane-travels`
- **Version:** `0.1.0`
- **Next.js:** `16.4.6`
- **React:** `19.3.0`
- **packageManager:** `pnpm@12.16.1` — Vercel detects this and uses pnpm automatically
- **No `engines` field** — Vercel defaults to its current LTS Node.js. Consider adding `"engines": { "node": ">=20" }` to pin the runtime, but this is non-blocking.

### Lockfile

`pnpm-lock.yaml` is present. Vercel requires this for reproducible installs. ✅

### Build command

`pnpm run build` → `next build`. Vercel auto-detects Next.js and uses this. No custom `vercel.json` is needed.

### TypeScript / tsconfig

Strict mode enabled. `moduleResolution: "bundler"` is compatible with Next.js 16. `@/*` path alias resolves to repo root, consistent with the import usage throughout the codebase. ✅

### Static generation

All routes are statically prerenderable. No runtime data fetching. No filesystem reads at request time. No environment assumptions that would cause a Vercel edge/serverless function to fail. ✅

### Image handling

Images are served via `<img>` tags with explicit `src`, `width`, `height`, `srcSet` and `sizes` — not Next.js `<Image>`. This is intentional (avoids the Next.js Image Optimization API and its configuration requirements). **No `images.domains` or `images.remotePatterns` config is needed.** All images are self-hosted in `public/`. ✅

---

## H. Git Status

**Current branch:** `main`  
**Remote:** `https://github.com/Shaamil777/Royal-Castellane-Travels.git`  
**Ahead of remote:** 13 commits (not pushed)

### Working tree

```
Untracked files:
  .agents/tasks/phase-7-cleanup/review.json
  .agents/tasks/phase-7-cleanup/review.md
```

No staged or modified tracked files. The working tree is clean except for the two agent task files, which are in `.agents/` (not tracked by git, not in `.gitignore` — they would be included in a commit if explicitly `git add`ed). These files do not affect the build or deployment.

### Recent commits

```
561c59d (HEAD -> main) docs: add phase-7 cleanup and deployment preparation report
faf72d7 fix: restore EnquiryForm.tsx deleted in phase 7 cleanup
3f6bb04 chore: phase 7 cleanup and Vercel preparation
0554814 docs: add Phase 6.0 final report
c2a1a42 fix: phase 6.0 — carousel reinit, preloader timeout, navbar phone removal, contact email, footer copyright
```

The 13 unpushed commits include all Phase 7 cleanup work. **The code on `main` is ahead of GitHub** — the deployment source (GitHub → Vercel) is behind. The push must happen before deployment.

---

## I. Known Bugs & Functional Issues

**Note:** These cannot be fully verified without a real browser session on a device. The analysis below is based on source code inspection only.

### (a) Preloader pointer-events fix

**Status: Fix is in place and correct.**

`public/assets/css/agency-brand.css` lines 5083–5091 contain:
```css
.preloader {
    pointer-events: none !important;
}
@keyframes preloader-auto-hide {
    0%,  87% { opacity: 1; }
    100%      { opacity: 0; }
}
.preloader:not(.preloader--out) {
    animation: preloader-auto-hide 4.6s linear 1 forwards;
}
```

The `pointer-events: none !important` on `.preloader` unconditionally prevents the full-screen overlay from blocking touch or click events at any point. The `preloader--out` class (added by React on `window.load` or the 2 s hard cap) also sets `pointer-events: none` and triggers the fade transition. This is a belt-and-suspenders approach. The CSS fix is confirmed in source.

### (b) Hamburger menu

**Status: React-controlled, no jQuery dependency. Should be reliable.**

`MobileMenu.tsx` is a pure React component with state managed via `SiteMenuProvider` context. It uses `inert` for accessibility, `useFocusTrap` for keyboard containment, and `aria-expanded` for screen readers. There is no reliance on jQuery's `meanmenu` for the mobile menu — that library is loaded by `main.js` for the desktop menu markup, but `MobileMenu.tsx` is entirely independent. Cannot be verified without browser testing.

### (c) Destination carousel arrows

**Status: Reinitialisation logic is in place, but browser testing is required.**

`ScriptLoader.tsx` destroys the stale Swiper instance on every `pathname` change and recreates it with correct `nextEl`/`prevEl` selectors, `observer: true`, and a double `requestAnimationFrame` remeasure. The `arrowNav` selector switches based on whether `.agency-home-hero` is present (homepage vs inner pages). The logic addresses the previously identified LAN-IP/stale-init issue. **Cannot be confirmed without real browser + device testing.**

### (d) Home breadcrumbs

**Status: Breadcrumbs are not shown on the homepage.** `InnerHero` is used only on inner pages (About, Blog, Contact, Blog articles). The homepage has no breadcrumbs. No issue.

### (e) LAN IP issue (192.168.x.x)

**Status: No LAN IP addresses exist anywhere in source, app, component, content, or CSS files.** The search returned zero results. The previously noted issue (carousel arrows broken over LAN because Swiper was initialised in `main.js` with a hardcoded IP) is resolved: `ScriptLoader.tsx` reinitialises Swiper via React, independent of `main.js`'s one-time initialisation. ✅

### (f) Client-side navigation

**Status: Architecture is correct.** `ScrollRestorer.tsx` handles scroll position on navigation. `ScriptLoader.tsx` re-runs script initialisation (Swiper, WOW, ScrollTrigger) on every `pathname` change. The global jQuery scripts are loaded once and reused. This pattern is correct for the hybrid React + legacy-script architecture. Browser testing is still the only definitive verification.

---

## J. Deployment Decision

## ✅ READY TO DEPLOY — after one required action

### Required before deployment

**Push to GitHub:**  
The `main` branch is 13 commits ahead of `origin/main`. Vercel deploys from GitHub. Without pushing, Vercel either deploys an outdated version or the deployment will fail on a new trigger.

```
git push origin main
```

No code changes are required.

### NEEDS ACTION (required)

| Item | Action |
|------|--------|
| **Git push** | `git push origin main` before triggering Vercel deployment |

### READY (verified safe for deployment)

| Item | Status |
|------|--------|
| Production build | Zero errors, zero warnings, 13/13 pages generated |
| TypeScript | Zero errors |
| All 6 blog articles | Slugs generated, images present, metadata set |
| `notFound()` on unknown slugs | Implemented |
| Contact form with no endpoint | Graceful degradation with phone fallback |
| `.env` files excluded from git | `.env*` in `.gitignore`; no secrets committed |
| No hardcoded dev URLs | Zero `localhost`/`127.0.0.1`/`192.168.x.x` in source |
| Brand image directory | 66 files, all referenced images present |
| Deleted template directories | Fully absent from `public/` |
| Preloader pointer-events fix | CSS fix confirmed in `agency-brand.css` |
| pnpm lockfile | Present |
| Next.js / Vercel compatibility | No conflicting config; purely static output |
| Navigation links | All point to valid routes; no broken links in rendered HTML |

### OPTIONAL (can be addressed post-launch)

| Item | Notes |
|------|-------|
| Dead code in `app/page.tsx` lines 50–325 | The `showSamplePackages` block containing `/tour-list` and `/tour-details` links is never rendered (flag is `false`). Can be removed in a future cleanup. |
| 29 stale `background-image` rules in `style.css` | Point to deleted `main-home/`, `home2/`, etc. directories. Never triggered by any active DOM element. No visible effect. Can be removed in a CSS cleanup pass. |
| `engines` field in `package.json` | Adding `"engines": { "node": ">=20" }` pins the Node.js version on Vercel. Not required. |
| Custom `not-found.tsx` | A branded 404 page would improve UX. Currently falls back to Next.js default. |
| `NEXT_PUBLIC_ENQUIRY_ENDPOINT` on Vercel | Configure when the agency has a form service (Formspree, Resend, etc.). The site and form work without it. |
| Browser/device testing | Carousel arrows and hamburger menu should be verified in a real browser after deployment. |

---

*Report generated by read-only audit. No files were modified, deleted, committed, or pushed.*
