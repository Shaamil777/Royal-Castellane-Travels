# CMS Phase 1.5 — Publishing Security Boundary POC

> **WARNING: ALL SQL SCRIPTS IN THIS DIRECTORY TARGET DISPOSABLE TEST DATABASES ONLY.**
> Never execute against a production, staging, or real Supabase project.

## Purpose

Proves and tests two security corrections identified in Phase 1.4:

1. **Publishing trust boundary** — `cms.publish_snapshot()` and `cms.rollback_snapshot()` are
   restricted to `service_role` only. Authenticated browser users can no longer call them directly.
2. **Viewer enquiry gap** — `cms.update_enquiry_status()` now explicitly rejects the viewer role.

## Prerequisites

- PostgreSQL 17.x running locally (`psql --version`)
- A disposable test database: `createdb -U postgres cms_poc_15_test`
- The `postgres` superuser (or equivalent) for role creation

## Run order

```powershell
# 1. Create disposable database
createdb -U postgres cms_poc_15_test

# 2. Create corrected functions (definitions only)
psql -U postgres -d cms_poc_15_test -f corrected-publishing-functions.sql
psql -U postgres -d cms_poc_15_test -f corrected-enquiry-function.sql

# 3. Run privilege verification
psql -U postgres -d cms_poc_15_test -f rpc-privilege-tests.sql

# 4. Run publishing authorization tests
psql -U postgres -d cms_poc_15_test -f publishing-authorization-tests.sql

# 5. Run enquiry authorization tests
psql -U postgres -d cms_poc_15_test -f enquiry-authorization-tests.sql

# 6. Run deactivation race tests
psql -U postgres -d cms_poc_15_test -f admin-deactivation-race-tests.sql

# 7. Drop disposable database when done
dropdb -U postgres cms_poc_15_test
```

## What changed from Phase 1.4

| Aspect | Phase 1.4 | Phase 1.5 |
|--------|-----------|-----------|
| `publish_snapshot()` EXECUTE | Granted to `authenticated` | Revoked from `authenticated`; granted to `service_role` only |
| `rollback_snapshot()` EXECUTE | Granted to `authenticated` | Revoked from `authenticated`; granted to `service_role` only |
| `update_enquiry_status()` viewer check | Missing — viewer could update | Explicit: `v_role NOT IN ('super_admin','editor')` raises FORBIDDEN |
| Call path for publish/rollback | Browser → PostgREST → RPC | Browser → Next.js Route Handler → server-side service-role client → RPC |

## Hosted Supabase notes

- `service_role` in hosted Supabase bypasses RLS by default and has superuser-equivalent
  SQL access. Confirm with `SELECT rolsuper FROM pg_roles WHERE rolname='service_role';`.
- `cms_internal BYPASSRLS` requires explicit grant by the `postgres` superuser in the
  Supabase dashboard. Must be verified on a disposable hosted project.
- `auth.uid()` via PostgREST JWT is NOT called by service-role RPCs — the trust chain is
  `Next.js verifies session → passes verified UUID as parameter → DB re-queries admin_profiles`.
  See `corrected-publishing-functions.sql` for the corrected trust model.

## Relationship to Phase 1.4 evidence

Phase 1.4 POC files in `docs/cms-phase-1.4-poc/` are preserved unchanged.
This directory contains only Phase 1.5 corrections and their test results.
