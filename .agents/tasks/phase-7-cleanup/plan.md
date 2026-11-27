# Royal Castellane Holidays — Phase 7 Cleanup Plan

**Based on:** `.agents/tasks/phase-7-cleanup/audit.md` (2026-11-27)  
**Repo root:** `Royal-Castellane-Travels/`  
**Build command:** `pnpm build` (runs `next build`)  
**Type-check command:** `pnpm exec tsc --noEmit`

---

## A. Safe Deletion List

Files conclusively verified as unused. Each entry states the file path (relative to repo root), why it is unused, and how that was verified.

### A1. Next.js default template SVGs (public root)

| Path | Reason unused | Verification method |
|---|---|---|
| `public/file.svg` | Next.js scaffold default; no source file, CSS, or component references it | Grep across all TSX/CSS/JS: zero matches |
| `public/globe.svg` | Next.js scaffold default; no reference anywhere | Grep: zero matches |
| `public/next.svg` | Next.js scaffold default; no reference anywhere | Grep: zero matches |
| `public/vercel.svg` | Next.js scaffold default; no reference anywhere | Grep: zero matches |
| `public/window.svg` | Next.js scaffold default; no reference anywhere | Grep: zero matches |

### A2. `.orig` backup files

| Path | Reason unused | Verification method |
|---|---|---|
| `public/assets/images/main-home/hero-bg.orig.png` | Backup of a file that was replaced; `.orig` suffix, no reference in any source | Grep: zero matches |
| `public/assets/images/main-home/hero-thumb.orig.png` | Backup; no reference in any source | Grep: zero matches |
| `public/images/Joyful Traveler on Yellow Suitcase.orig.png` | Backup inside the unreferenced `public/images/` duplicate tree | Grep: zero matches |
| `public/images/main-home/hero-bg.orig.png` | Backup inside the unreferenced `public/images/` duplicate tree | Grep: zero matches |

### A3. JS files in `public/assets/js/` not loaded by ScriptLoader

| Path | Reason unused | Verification method |
|---|---|---|
| `public/assets/js/script.js` | Not in `ScriptLoader.tsx` load list; contains only a `ScrollSmoother.create()` call that is itself guarded so it never executes (no `#smooth-wrapper` exists in any intended page) | `ScriptLoader.tsx` reviewed; guard confirmed |
| `public/assets/js/ScrollSmoother.min.js` | Not in `ScriptLoader.tsx` load list; only `script.js` would need it, and `script.js` is itself unloaded | `ScriptLoader.tsx` reviewed |
| `public/assets/js/smoothscrool.js` | Not in `ScriptLoader.tsx` load list; no source file references it | `ScriptLoader.tsx` reviewed; grep: zero matches |
| `public/assets/js/validator.js` | Not in `ScriptLoader.tsx` load list; no source file references it | `ScriptLoader.tsx` reviewed; grep: zero matches |
| `public/assets/js/vanilla-titl-main.js` | Not in `ScriptLoader.tsx` load list; no source file references it | `ScriptLoader.tsx` reviewed; grep: zero matches |

### A4. Template app routes (15 route directories)

Each directory contains one `page.tsx` file with hardcoded template content. None are linked from the navbar, footer, or any intended page. The 5 required routes (`/`, `/about`, `/contact`, `/blog`, `/blog/[slug]`) are confirmed unaffected.

| Path | Reason unused |
|---|---|
| `app/blog-2colum/` | Template demo; hardcoded `main-home-classic` images; no nav link |
| `app/blog-details/` | Template demo; superseded by `/blog/[slug]`; hardcoded markup |
| `app/blog-list/` | Template demo; superseded by `/blog`; hardcoded markup |
| `app/destination/` | Template demo; nav points to `/#destinations` (homepage section), not this route |
| `app/donation/` | Template leftover; no charity function; no nav link |
| `app/donation-details/` | Template leftover; no charity function; no nav link |
| `app/galary/` | Template demo; misspelled; no nav link |
| `app/login/` | Template leftover; no auth system; no nav link |
| `app/service/` | Template demo; generic service page; no nav link |
| `app/service-details/` | Template demo; generic; no nav link |
| `app/team/` | Template demo; uses `home3` template people images; no nav link; `homepageTeam` array is empty |
| `app/team-details/` | Template demo; generic; no nav link |
| `app/tour-details/` | Template demo; the homepage "all destinations" link is gated by `homepageFlags.showSamplePackages: false` |
| `app/tour-grid/` | Template demo; no nav link |
| `app/tour-list/` | Template demo; "explore more" links are inside hidden sample packages section; no nav link |

### A5. Components used only by template routes (remove after A4 + build passes)

| Path | Reason unused | Verification method |
|---|---|---|
| `components/Breadcrumb.tsx` | Imported exclusively by the 15 template route pages; not used by any of the 5 intended routes (which use `InnerHero` directly) | Import trace across all 32 component and 5 intended route files |
| `components/EnquiryForm.tsx` | Imported exclusively by the 15 template route pages; intended routes use `ContactForm.tsx` | Import trace; grep confirms zero use in intended routes |

### A6. Template image directories in `public/assets/images/` (remove after A4 build passes)

These directories are referenced only by the 15 template route pages. Once those routes are deleted and the build passes, these directories have no remaining consumers.

| Path | File count | Approx size | Referenced by |
|---|---|---|---|
| `public/assets/images/main-home/` | 72 | ~4 MB | Template routes only |
| `public/assets/images/main-home-classic/` | 44 | ~300 KB | Template routes only |
| `public/assets/images/home2/` | 39 | ~300 KB | Template routes only |
| `public/assets/images/home3/` | 41 | ~600 KB | Template routes only |
| `public/assets/images/home4/` | 20 | ~200 KB | Template routes only |
| `public/assets/images/inner-page/` | 15 | ~180 KB | Template routes only |

### A7. Loose template images directly in `public/assets/images/`

| Path | Reason unused | Verification method |
|---|---|---|
| `public/assets/images/fav-icon.png` | No code reference; superseded by `royal-castellane/favicon.png` | Grep across all source files: zero matches |
| `public/assets/images/footer-log2.png` | No code reference | Grep: zero matches |
| `public/assets/images/footer-logo.png` | No code reference; superseded by `royal-castellane/logo.webp` | Grep: zero matches |
| `public/assets/images/logo.png` | No code reference; superseded by `royal-castellane/logo.webp` | Grep: zero matches |
| `public/assets/images/hero-bg.png` | 2.4 MB loose file. `style.css` references `url(../images/main-home/hero-bg.png)` (inside the `main-home/` subdirectory), not this loose file. No reference to the loose path found in any CSS or source file. | CSS path analysis; grep: zero matches for `/assets/images/hero-bg` |
| `public/assets/images/Joyful Traveler on Yellow Suitcase.png` | 1.3 MB template leftover; no code reference | Grep: zero matches |

### A8. `public/images/` entire bare tree (238 files, ~12.7 MB)

The entire `public/images/` directory is a near-duplicate of `public/assets/images/` created when the template was extracted. No source file, CSS file, or component references `/images/...` paths — all application references use `/assets/images/...`. Safe to delete the whole tree as a single operation.

### A9. Documentation file

| Path | Reason unused | Verification method |
|---|---|---|
| `docs/template-favicon-original.ico` | Original template favicon kept for reference; no code reference | Grep: zero matches; no import or link in source |

---

## B. Files to Keep

| File / Directory | Why required |
|---|---|
| `app/page.tsx` | Homepage — renders all homepage sections |
| `app/about/page.tsx` | About page — full custom content |
| `app/contact/page.tsx` | Contact page — form and location |
| `app/blog/page.tsx` | Blog listing page |
| `app/blog/[slug]/page.tsx` | Blog article page with `generateStaticParams` |
| `app/layout.tsx` | Root layout — loads all CSS, shared components, metadata |
| `app/globals.css` | App-level CSS; loaded by Next.js app router convention (not via explicit import) |
| `components/` (all 30 active components) | Every component is imported by at least one intended route or the shared layout |
| `content/` (all files) | Data layer for all pages; imported by components |
| `public/assets/css/` (all 14 linked CSS files) | All are listed in `app/layout.tsx` cssFiles array or imported by the app |
| `public/assets/css/agency-brand.css` | Brand styles; Cormorant Garamond font import; royal-castellane image references; protected by rule |
| `public/assets/js/` (all 19 ScriptLoader-loaded files) | Loaded sequentially by `ScriptLoader.tsx`; removing any breaks the initialisation chain |
| `public/assets/js/main.js` | Master jQuery initialisation; protected by rule |
| `public/assets/images/royal-castellane/` (all 71 files) | All brand images; referenced via content data files and CSS; protected by rule |
| `public/assets/fonts/` | Cormorant Garamond (required by `agency-brand.css`) and Flaticon (referenced by `style.css`) — keep all |
| `public/assets/webfonts/` | Font Awesome font files; required by `all.min.css` |
| `public/assets/css/fonts/bootstrap-icons.woff` / `.woff2` | Referenced by `bootstrap-icons.css` |
| `package.json` | Project manifest |
| `pnpm-lock.yaml` | Lockfile — required for reproducible installs on Vercel |
| `package-lock.json` | Present alongside pnpm lockfile; do not delete |
| `next.config.ts` | Next.js config |
| `retry-mkdir.js` | Windows dev-environment workaround; imported by `next.config.ts`; harmless on Vercel |
| `tsconfig.json` | TypeScript config with `strict: true` and `@/*` path alias |
| `pnpm-workspace.yaml` | Suppresses build scripts for `sharp` and `unrs-resolver` on Windows |
| `.gitignore` | Prevents committing secrets and Vercel artefacts |

---

## C. Files Requiring Review

Do not delete these without additional verification.

| File | Reason for uncertainty | Recommended action |
|---|---|---|
| `public/assets/css/style-light.css` | Not in `app/layout.tsx` cssFiles array; no import found in any source file. Contains light-theme background overrides. Likely a template leftover but removal requires a full `pnpm build` to confirm no dynamic import path. | Run `pnpm build` after removing; restore if build fails. |
| `public/assets/css/bootstrap-icons.css` | Not in `app/layout.tsx`. Bootstrap Icons `bi-*` classes are not used by intended-route components (Font Awesome `fa-*` classes are used instead), but `style.css` may reference `bi-*` dynamically via selectors not easily traced by grep. | Run `pnpm build` after removing and visually check all pages for missing icons. |
| `app/page.module.css` | Not imported anywhere in `app/page.tsx` or any other file (confirmed by file search). Appears to be the Next.js default template module CSS. Very likely safe, but listed as REVIEW in the audit. | Confirm no import exists, then delete. Build will catch any import error. |
| `public/assets/js/three.min.js` | 820 KB file. Loaded by `ScriptLoader.tsx`. `hover.js` (also loaded) depends on the global `THREE` object it provides. `main.js` calls `dataItemHover()` which initialises `hoverEffect` on `.data-img-hover` elements. No intended page uses `.data-img-hover`, but removing `three.min.js` while `hover.js` is loaded will throw a `ReferenceError` at startup. Safe removal requires either removing `hover.js` from the ScriptLoader and the `dataItemHover()` call from `main.js`, or accepting the startup error. Both changes modify `main.js` (protected file) and go beyond asset cleanup. | Keep for now. Flag for a future round that includes a `main.js` audit. |
| `public/assets/fonts/Flaticon.*` (5 files: `.eot`, `.svg`, `.ttf`, `.woff`, `.woff2`) | `style.css` contains a `@font-face` declaration for Flaticon. The font powers icon glyphs used in template sections via CSS class names. After template routes are removed the Flaticon CSS selectors may become dead code, but confirming this requires a CSS selector audit of `style.css` against the remaining intended pages. | Keep until a `style.css` selector audit confirms no Flaticon glyphs are used in intended pages. |
| `public/assets/fonts/Flaticond41ds.eot` | Appears to be a corrupted or duplicate Flaticon EOT variant. No explicit reference found, but it may be a browser-fallback variant of the main Flaticon font. | Keep alongside the other Flaticon files. |

---

## D. Proposed Dependency Removals

**None.** The dependency list is minimal and entirely correct:

- `next`, `react`, `react-dom` — framework; used everywhere.
- `@types/node`, `@types/react`, `@types/react-dom`, `typescript` — dev types and compiler; all required for `pnpm build`.

No unused packages were identified. No packages to remove. Do not upgrade any package during this cleanup.

---

## E. Proposed CSS Cleanup

Only stylesheet *files* (not `agency-brand.css`) confirmed unused:

| File | Evidence of non-use |
|---|---|
| `public/assets/css/style-light.css` | Not listed in `app/layout.tsx` cssFiles array. No `import` or `<link>` reference found in any TSX, TS, or JS file in the codebase. Contains light-theme overrides for template image backgrounds not used by any intended page. **Classify as REVIEW** (see Section C) — delete only after build verification. |

No intra-file CSS edits (selector removal) are proposed in this plan. `style.css` contains many template-specific selectors, but it also contains the layout and responsive rules used by intended pages. Selector-level cleanup is a separate, later task requiring full visual regression testing.

---

## F. Deployment Preparation Issues

### F1. Contact form endpoint is empty — Action required before launch

`content/agency.ts` exports `enquiryEndpoint = ""`. When a visitor submits the contact form, the form handler reads this value and silently does nothing. The site will deploy and display correctly, but the contact form will not submit.

**Before launch:** Set a real form backend (Formspree, Resend, EmailJS, or a custom API route). The value should be passed via an environment variable (e.g. `NEXT_PUBLIC_ENQUIRY_ENDPOINT`) rather than hardcoded, so it can differ between environments. This is not a build blocker — Vercel will deploy without it — but it is a functional blocker.

### F2. `experimental.cpus: 1` in next.config.ts — Harmless on Vercel, minor build slowdown

This was added to work around Windows filesystem `EPERM` errors during local development. On Vercel (Linux) it is unnecessary and limits build parallelism. It will not cause a deployment failure.

**Recommended:** Remove the `cpus: 1` line from `next.config.ts` before the first Vercel deployment to allow normal build performance.

```ts
// Remove this block from next.config.ts:
experimental: {
  cpus: 1,
},
```

### F3. `name: "travelik-next"` in package.json — Cosmetic, not a blocker

The `name` field still holds the original template name. Vercel does not use it for routing or configuration, but it should be updated before the public launch for clarity.

**Recommended:** Change `"name": "travelik-next"` to `"name": "royal-castellane-travels"`.

### F4. No environment variable configuration — Document before launch

No `.env.example` or equivalent exists. The two values that will need environment variables before launch are:

- `NEXT_PUBLIC_ENQUIRY_ENDPOINT` (contact form submission URL — see F1)
- Any Google Maps embed URL if the client wants the interactive map (currently `embedUrl: ""` in `content/contact.ts`)

Create a `.env.example` file at the repo root listing these variables with placeholder values so the Vercel project configuration is clear.

### F5. No hardcoded localhost or LAN IPs — Confirmed clear

No hardcoded `localhost`, `127.0.0.1`, or `192.168.x.x` addresses were found in any source file. This check is clear.

### F6. No committed secrets — Confirmed clear

No API keys, tokens, or credentials were found in any committed file. The `.gitignore` correctly excludes `.env*` files.

### F7. Dynamic route static generation — Confirmed correct

`/blog/[slug]` has `generateStaticParams` and reads from `content/blog.ts` (a local file). No filesystem access outside `public/` or `content/` is used. This is compatible with Vercel's serverless build.

### F8. Image optimisation — No `next/image` used, all assets are in `public/`

The project uses `<img>` tags via the `MediaImg` component rather than Next.js `<Image>`. No `images.domains` or `images.remotePatterns` configuration is needed. All images are served from `public/assets/images/royal-castellane/` as static files. This is fully compatible with Vercel.

---

## G. Deletion Groups (Execution Order)

Execute each group sequentially. After Groups 1–3, run `pnpm build` and `pnpm exec tsc --noEmit` before proceeding. After Groups 4 and 5, run `pnpm build` again to confirm the final clean state.

---

### Group 1 — Unused public assets (unreferenced static files)

**Prerequisite:** None. These files have no references anywhere; deleting them cannot affect the build or runtime.

**Delete:**

```
public/file.svg
public/globe.svg
public/next.svg
public/vercel.svg
public/window.svg

public/assets/images/main-home/hero-bg.orig.png
public/assets/images/main-home/hero-thumb.orig.png

public/assets/js/script.js
public/assets/js/ScrollSmoother.min.js
public/assets/js/smoothscrool.js
public/assets/js/validator.js
public/assets/js/vanilla-titl-main.js

docs/template-favicon-original.ico
```

**Delete entire directory:**

```
public/images/           (entire tree — 238 files, ~12.7 MB)
```

**Verify:** `pnpm build` completes without error. TypeScript: `pnpm exec tsc --noEmit` — no new errors.

---

### Group 2 — Unused template app routes

**Prerequisite:** Group 1 complete and build passing.

**Delete these 15 route directories** (each contains one `page.tsx`):

```
app/blog-2colum/
app/blog-details/
app/blog-list/
app/destination/
app/donation/
app/donation-details/
app/galary/
app/login/
app/service/
app/service-details/
app/team/
app/team-details/
app/tour-details/
app/tour-grid/
app/tour-list/
```

**Verify:** `pnpm build` completes without error. Confirm the 5 intended routes still build: `/`, `/about`, `/contact`, `/blog`, `/blog/[slug]`. Run `pnpm exec tsc --noEmit` — no errors.

---

### Group 3 — Template-only components and their image directories

**Prerequisite:** Group 2 complete and build passing. With the 15 template routes gone, `Breadcrumb.tsx` and `EnquiryForm.tsx` have no importers and the template image directories have no consumers.

**Delete files:**

```
components/Breadcrumb.tsx
components/EnquiryForm.tsx
app/page.module.css
```

**Delete loose template images directly in `public/assets/images/`:**

```
public/assets/images/fav-icon.png
public/assets/images/footer-log2.png
public/assets/images/footer-logo.png
public/assets/images/logo.png
public/assets/images/hero-bg.png
public/assets/images/Joyful Traveler on Yellow Suitcase.png
```

**Delete template image directories:**

```
public/assets/images/main-home/
public/assets/images/main-home-classic/
public/assets/images/home2/
public/assets/images/home3/
public/assets/images/home4/
public/assets/images/inner-page/
```

**Verify:** `pnpm build` completes without error. `pnpm exec tsc --noEmit` — no errors. Confirm `components/` still contains all 30 active components. Confirm `public/assets/images/royal-castellane/` is untouched.

---

### Group 4 — Dependency removals

**None.** All 7 dependencies (3 production, 4 dev) are confirmed in use. No package removals are proposed.

---

### Group 5 — Vercel preparation config changes

**Prerequisite:** Groups 1–3 complete and build passing.

**Change 1 — Remove `cpus: 1` from `next.config.ts`**

Edit `next.config.ts`. Remove the `experimental` block entirely:

```ts
// Before:
const nextConfig: NextConfig = {
  experimental: {
    cpus: 1,
  },
};

// After:
const nextConfig: NextConfig = {
};
```

**Change 2 — Update package name in `package.json`**

Change `"name": "travelik-next"` to `"name": "royal-castellane-travels"`.

**Change 3 — Create `.env.example` at repo root**

Create a new file `/.env.example` with the following contents:

```
# Contact form submission endpoint (Formspree, Resend, EmailJS, etc.)
NEXT_PUBLIC_ENQUIRY_ENDPOINT=

# Google Maps embed URL for the contact page map (optional — leave empty to show photo instead)
NEXT_PUBLIC_MAP_EMBED_URL=
```

This file documents required environment variables for whoever configures the Vercel project. It is safe to commit (no secrets, all values are blank).

**Verify:** `pnpm build` completes without error. `pnpm exec tsc --noEmit` — no errors. Confirm the build output reports the correct route count (5 routes: `/`, `/about`, `/contact`, `/blog`, `/blog/[slug]`).

---

## Digest

| Section | Files touched | Key detail |
|---|---|---|
| Group 1 | 14 named files + `public/images/` tree (238 files) | All unreferenced; zero build impact |
| Group 2 | 15 `app/*/page.tsx` dirs | Template routes; build verifies 5 required routes intact |
| Group 3 | `components/Breadcrumb.tsx`, `components/EnquiryForm.tsx`, `app/page.module.css`, 6 loose images, 6 image dirs | Dependent on Group 2 build passing |
| Group 4 | None | No dep removals |
| Group 5 | `next.config.ts`, `package.json`, new `.env.example` | Config-only changes; no functionality affected |
| REVIEW — do not touch | `public/assets/css/style-light.css`, `public/assets/css/bootstrap-icons.css`, `public/assets/js/three.min.js`, `public/assets/fonts/Flaticon.*` | Require build + visual verification before any action |
| Deployment blocker | `content/agency.ts`: `enquiryEndpoint = ""` | Contact form silent no-op until real endpoint is set |
