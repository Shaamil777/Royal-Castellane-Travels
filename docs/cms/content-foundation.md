# CMS Milestone 1 content foundation

## Schema

The two additive migrations follow the existing administrator and security-hardening migrations. `20261205000000_cms_content_foundation.sql` creates the models and access boundary. `20261205010000_cms_blog_baseline.sql` imports the six existing published articles, their categories, cover media, and structured body blocks from `content/blog.ts`. Published rows imported by the migration are the initial baseline. Other content stays in the existing frontend source until an approved import and integration milestone.

| Private table | Purpose and relationships |
| --- | --- |
| `content_media` | Stable asset key, approved URL or repository asset path, intrinsic dimensions, alt text, optional focal point and responsive derivative. Referenced by hero, SEO, destination, leadership, cover and article-block records. |
| `content_settings` | One settings row per state. Business name and tagline, location, address, public email, WhatsApp destination and greeting, Google review fields, and default SEO and social image. |
| `content_phones` | Ordered public telephone links and display copy. At most one primary phone in each state. |
| `content_navigation` | Ordered main, footer and social links, and one header CTA per state. Supports footer label overrides. |
| `content_pages` | Home, About, Contact, Blog, footer and drawer page keys with title, hero reference, SEO title, SEO description, canonical URL and social image. |
| `content_sections` | Named sections per page and state. Common fields include eyebrow, headings, body and two CTA slots. The page and its sections share a state. |
| `content_section_items` | Named and ordered copy, link and media slots for sections, including gallery and logo uses. Parent section and item share a state. Application-owned slot keys will map these records to existing components. |
| `content_destinations` | Destination slug, name, description, CTA target, hero/card media and SEO. |
| `content_leaders` | Leader slug, name, designation, portrait, short description and biography. |
| `content_categories` | Slug and display label referenced by articles. |
| `content_articles` | Slug, category, cover, title, excerpt, authorship, dates, reading time, featured state and SEO. A draft can reuse the slug of its currently published counterpart. The catalogue slug is unique within each state. |
| `content_article_blocks` | Ordered paragraphs, H2–H4 headings, images with optional captions, and bullet or numbered lists. Each block has exactly the fields allowed for its type and shares its article's state. |

Rows carry UUIDs, `draft` or `published` state, position, visibility, timestamps, and optimistic revision counters. Writes record the authenticated administrator in `updated_by`. That field stays inside the database. Foreign keys protect referenced records from deletion and preserve page, section, article, and media relationships. Draft articles may reuse published media and categories, or reference drafts. A future release validator must resolve and validate references before publication.

## Access

All twelve tables live in `cms_private`, have RLS enabled with no client policies, and grant no direct table access to `PUBLIC`, `anon`, `authenticated`, or `service_role`. Keep `cms_private` and `cms_rpc_private` outside the Data API's exposed schemas. Preserve the existing administrator migrations and their grants.

Three public invoker RPCs delegate to private definer functions owned by `postgres` with fixed search paths. Only `authenticated` has EXECUTE. The private functions derive the actor from the signed Supabase user JWT, require password authentication, and check the active database profile. Writes lock the actor row for the transaction to coordinate with administrator demotion and deactivation.

| Role | Rights at this milestone |
| --- | --- |
| Viewer | `cms:read` permits admin reads of published records. |
| Editor | Viewer rights and `content:write` permit draft reads, creation and edits. |
| Super Admin | Editor rights and `content:delete` permit revision-checked draft deletion, in addition to existing administrator management. |

Every runtime save and delete is draft-only. The RPCs do not accept an actor, status, timestamp, or revision inside the edit payload. Updates and deletes require the expected revision. Conflicts require reloading the draft before resubmission. Foreign-key violations can also signal an in-use record. The runtime exposes no state transition or rollback function.

`lib/cms/content.ts` uses the request's existing Supabase session provider and publishable credential. It validates inputs, reuses CMS permission checks, and normalizes database errors. `lib/cms/content-validation.ts` validates known resource fields, structured block variants, safe URL formats, and returned rows. Creating or saving drafts requires full editable values, including `position` and `visible`. Omitted optional values are cleared. The mutation contract does not accept raw HTML, CSS, or JavaScript. Future renderers must continue to treat text as text and enforce provider and map allowlists.

## Local migration and verification

1. Use the existing disposable local Supabase procedure in `supabase/README.md`, or the isolated PostgreSQL 17 test below. Keep the private schemas out of exposed schemas. Apply the existing base and hardening files first, then the content foundation and blog baseline in filename order, as `postgres`. Let the migration runner manage each transaction and history entry.
2. On a disposable PostgreSQL 17 cluster, the test script creates synthetic Auth identities and roles, applies all four checked-in SQL files, tests privilege boundaries and data integrity, and stops and removes the cluster. It binds only to loopback and supplies its own child-process libpq settings. Run from the repository root on Windows.

   ```powershell
   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/cms/content-postgres.mjs 'C:/Program Files/PostgreSQL/17/bin'
   node --conditions=react-server --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/cms/content.test.mjs tests/cms/auth.test.mjs tests/cms/recovery.test.mjs
   & .\node_modules\.bin\tsc.CMD --noEmit --incremental false
   ```

3. For a later separately approved Supabase deployment, follow the existing hosted operator runbook for project selection and connection. First review the exact pending filenames, check history, then verify the two new history entries, the six baseline slugs, exposed-schema settings, and per-role RPC behavior. The PostgreSQL fixture tests the actual SQL but simulates Supabase Auth claims and does not run a real PostgREST instance. Rehearse the public RPC schema cache and GoTrue password/recovery token behavior on the disposable local Supabase stack before any hosted application.

Dashboard forms, bulk content import outside the journal, file uploads, enquiries, snapshot delivery, public integration, preview, publishing, and rollback are reserved for later milestones.
