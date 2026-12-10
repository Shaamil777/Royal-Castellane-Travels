# CMS Milestone 2 enquiry management

## Local rehearsal

The real Supabase rehearsal is blocked on this Windows workstation. Docker CLI 29.6.1 is installed, but the Docker Desktop Linux engine pipe `dockerDesktopLinuxEngine` was absent. The local WSL command reported WSL is not installed. No local Supabase listener was available on the expected ports, and the Supabase CLI was not on PATH. The repository pins v3.5.0 for the supplied external CLI. No tools or dependencies were installed and no hosted connection was attempted.

The disposable PostgreSQL test applies the actual migrations with synthetic roles and JWT claims. Endpoint tests mock dependencies including database failures. They do not establish GoTrue sign-in, PostgREST schema exposure or RPC cache behavior, or live CMS session transport. Once the Linux engine and pinned CLI are available, use the disposable stack procedure in `supabase/README.md`. Before any hosted migration, rehearse the following locally:

1. Sign in with synthetic Super Admin, editor, viewer, inactive and normal Auth users. Check `/api/admin/session` and both protected modules.
2. Confirm that private schemas are outside the PostgREST exposed set. Verify profile grants, administrator authorization, published content reads and rejection of published mutations using the actual user JWTs.
3. Exercise the intake RPC through the disposable stack's gateway with its own server key. Verify denial for anonymous and ordinary authenticated roles, plus denial of direct enquiry-table access.
4. Replay a synthetic intake request through that gateway. Confirm one inbox row, then test filtering, status, archive and notes as an editor. Verify a viewer and a recovery session cannot read or change enquiries. The application intake transport requires the pinned hosted development origin. Rehearse that end-to-end form path only against the approved development project.

## Migration

Apply `20261205020000_cms_enquiries.sql` after the two administrator and two content migrations. Let the migration runner manage the transaction and history record.

| Private table | Purpose |
| --- | --- |
| `cms_private.enquiries` | Submitted fields, source, receive time, operational status and revision, plus internal deduplication metadata. A database trigger blocks changes to customer fields and intake metadata. |
| `cms_private.enquiry_notes` | Append-only internal notes with author ID, display name at the time of the note, timestamp and idempotency key. |
| `cms_private.enquiry_status_history` | One row per actual status change with previous and new status, revision, actor ID and display name, and timestamp. |
| `cms_private.enquiry_requests` | One durable mapping per accepted request ID to the enquiry that satisfies it. Several request IDs can map to one enquiry. |

All four tables have RLS enabled, no client policies, and no direct table grants to public-facing roles. The private schemas remain unexposed. The controlled submit RPC is granted to `service_role` only. Staff RPCs are granted to `authenticated` and require a verified password JWT and an active editor or Super Admin profile in the database. The app also checks the existing `enquiries:read` or `enquiries:write` permission. Staff mutations never accept an actor ID. Status changes acquire the enquiry row lock, check its revision, and write the change and history in one transaction. Archive is a status. An authorized staff member can reopen an archived record. Opening an enquiry does not change its status.

The follow-up migration `20261205070000_cms_enquiry_replay_protection.sql` creates the mapping table, backfills request IDs already stored on enquiries, and replaces the intake RPC in the same transaction. Pause intake and let in-flight requests finish before running it as `postgres` with the migration runner managing the transaction. Old request IDs that were accepted by fingerprint deduplication alone were never stored and cannot be backfilled from the database.

An application rollback can retain the mapping table and RPC. For a database rollback, pause and drain intake, and preserve the mappings in the database or in a restricted backup. Restoring the previous RPC makes requests deduplicated under alternate IDs eligible to create duplicates after the fingerprint window. Keep intake paused until durable replay protection is restored. Include the mapping table in any future enquiry retention design, since discarding a mapping ends replay protection for that ID.

## Intake and operator use

`POST /api/enquiry` accepts only bounded same-origin JSON. The server validates and normalizes all fields and uses India business dates for validation. The form accepts a required name and phone, and optional email, destination, travel date, traveler count and message. Source is an allowlisted Contact or Home booking value. Success returns only `{ "ok": true }` after an insert or a match to an already saved submission. Invalid requests, oversized payloads, foreign origins, throttled attempts, conflicting retry keys and database failures get sanitized non-success responses. There is no public lookup endpoint.

The browser reuses its submission UUID for an unchanged retry. PostgreSQL records each accepted UUID in the same transaction as the new enquiry or the match to an existing one. Replays with the same normalized payload stay idempotent after the ten-minute window. A changed payload using the same UUID is rejected. A fresh UUID with an identical normalized payload maps to the existing enquiry within ten minutes. After that window, a fresh UUID may create a new enquiry subject to rate limits. Rejected and throttled requests leave no mapping. An advisory transaction lock makes deduplication and rate checks consistent across app instances. The database allows at most five new submissions per normalized phone and 120 total per rolling hour. The app also applies a short process-level request budget, an optional per-address budget based on the Vercel-managed IP header, and a honeypot. IP addresses are absent from the database. Configure an edge rate limit or bot challenge only if needed and authorized for the chosen deployment. [Vercel request headers](https://vercel.com/docs/headers/request-headers)

The homepage passes only destination and date to Contact. With JavaScript, the handoff uses a fragment that Contact clears after prefill. The native form fallback sends those same fields as query parameters. The existing Contact layout uses its normal loading, success, unavailable, and error feedback. The admin inbox offers pagination, literal name, phone, email and destination search, status filters, and received-date filters. Search text travels in a POST body, outside URL and request-path logs. Details expose phone and email links where available and WhatsApp only for an explicitly international number. Internal notes and history are paginated.

## Deployment prerequisites and notification design

- The application intake adapter is pinned to `https://ppiamjxkzgqrwjppuktt.supabase.co`. It accepts only a Supabase Secret API key with the `sb_secret_` prefix in `CMS_ENQUIRY_SERVICE_KEY`. It sends the key as `apikey` to that project's fixed intake RPC and rejects redirects. Keep the key in the approved server-only secret store and out of client variables, logs, and committed files. CMS sign-in continues to use its publishable credential. A different project requires a separately reviewed change to the pin. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- Set `CMS_ENQUIRY_ORIGIN` when the public origin differs from `CMS_ORIGIN`. Match the visitor-facing canonical origin exactly. Rehearse the migrations and gateway on a disposable stack before separately approving hosted intake. Confirm retention and customer-data handling for entries, notes, and audit history. Prevent request-body logging for the intake and authenticated search routes.
- No provider or notification worker is configured. The inbox is the source of truth. If notifications are approved, add an outbox row in the same transaction as each new enquiry, unique by enquiry and notification type. The worker should claim jobs safely, retry with backoff, use a stable provider idempotency key, and record sanitized delivery state. A delivery failure should leave the stored enquiry and its inbox status intact. Prefer notifications that link authorized operators to the inbox.

## Local automated checks

```powershell
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/cms/content-postgres.mjs 'C:/Program Files/PostgreSQL/17/bin'
node --conditions=react-server --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/cms/enquiries.test.mjs tests/cms/content.test.mjs tests/cms/auth.test.mjs tests/cms/recovery.test.mjs
& .\node_modules\.bin\tsc.CMD --noEmit --incremental false
```
