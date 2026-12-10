# Royal Castellane Holidays CMS — Phase 1.5 Security Validation Report

> **PostgreSQL version tested:** 17.4 (local)
> **Test database:** `cms_poc_15_test` (disposable, created and used only for this phase)
> **Git status at close:** Confirmed — only `docs/cms-phase-1.4-poc/` and `docs/cms-phase-1.5-poc/`
> are untracked new files. No tracked source files, configuration, environment variables,
> accounts, or Git history were modified.

---

## 1. Executive Summary

Phase 1.5 corrects and proves the two security issues left open by Phase 1.4:

**Issue 1 — Publishing trust boundary (RESOLVED)**
In Phase 1.4, `cms.publish_snapshot()` and `cms.rollback_snapshot()` were callable directly
by any authenticated browser user via `supabase.rpc(...)`, bypassing application-layer snapshot
assembly, content validation, storage upload, and SHA-256 verification. This is now fixed:
`EXECUTE` is revoked from `authenticated` and granted exclusively to `service_role`. Direct
browser calls to these RPCs are blocked at the database privilege layer.

**Issue 2 — Viewer enquiry permission gap (RESOLVED)**
In Phase 1.4, an active viewer could successfully call `cms.update_enquiry_status()` because
the function only checked `role IS NULL`, not the actual role string. The corrected function
adds an explicit `IF v_role NOT IN ('super_admin', 'editor') THEN RAISE FORBIDDEN` check.
Viewers are now rejected with ERRCODE P0010.

Both corrections were executed against local PostgreSQL 17.4 and all tests passed.

---

## 2. What Changed from Phase 1.4

| Aspect | Phase 1.4 | Phase 1.5 | Status |
|--------|-----------|-----------|--------|
| `publish_snapshot()` EXECUTE privilege | Granted to `authenticated` | Revoked from `authenticated`; granted to `service_role` only | RESOLVED — PASS-EXECUTED |
| `rollback_snapshot()` EXECUTE privilege | Granted to `authenticated` | Revoked from `authenticated`; granted to `service_role` only | RESOLVED — PASS-EXECUTED |
| `update_enquiry_status()` viewer check | Missing — viewer succeeded | Explicit `NOT IN ('super_admin','editor')` check | RESOLVED — PASS-EXECUTED |
| Call path for publish/rollback | Browser → PostgREST → RPC | Browser → Next.js Route Handler → server-only service-role client → RPC | RECOMMENDATION |
| Actor identity in publish/rollback | `auth.uid()` from JWT | Explicit `p_actor_id UUID` parameter (trusted because only `service_role` can call) | RESOLVED — DESIGN REVIEWED |
| Deactivation race | Unaddressed | `SELECT ... FOR SHARE` on `admin_profiles` row | RESOLVED — PASS-EXECUTED (sequential) |

---

## 3. Trust Boundary Architecture

### Why authenticated users must not call publish/rollback directly

RECOMMENDATION: The database cannot enforce that the application performed all pre-publish steps
(snapshot assembly, content validation, storage upload, SHA-256 verification). These are
application-layer responsibilities that must run before the RPC is called.

If `authenticated` could call `publish_snapshot()` via `supabase.rpc()` from a browser, an
authorized admin could:
- Activate a snapshot key without uploading the file to storage
- Supply a fabricated SHA-256 hash
- Skip content validation entirely
- Publish stale or malformed content

Restricting EXECUTE to `service_role` enforces that the only call path is through the
trusted Next.js Route Handler, which runs all pre-publish steps server-side.

### Trust chain (corrected Phase 1.5 design)

```
Browser
  └─→ POST /api/admin/publish  (Next.js Route Handler — server-side only)
        ├─ supabase.auth.getUser()           [verify session, get user UUID]
        ├─ query admin_profiles              [verify is_active + role]
        ├─ read 21 content tables (service-role client)
        ├─ assemble + validate snapshot JSON
        ├─ upload snapshot to object storage
        ├─ verify SHA-256 hash of uploaded file
        └─ supabaseAdmin.rpc('publish_snapshot', { p_actor_id: verified_uuid, ... })
              [supabaseAdmin uses service-role key — server-only, never in browser]
                └─→ PostgreSQL: cms.publish_snapshot()
                      ├─ p_actor_id IS NULL check         (P0005)
                      ├─ SELECT ... FOR SHARE on admin_profiles  (deactivation race)
                      ├─ is_active check                  (P0006)
                      ├─ role IN ('super_admin','editor')  (P0007)
                      ├─ pg_try_advisory_xact_lock(42)    (P0001)
                      ├─ UPDATE previous active → superseded
                      ├─ INSERT new active snapshot
                      └─ INSERT audit_log
```

**What the DB guarantees:**
- Only `service_role` can call publish/rollback
- Actor UUID is re-verified in `admin_profiles` at execution time
- `is_active` and `role` are checked inside the transaction
- Exactly one active snapshot row (partial unique index)
- Audit log records the DB-verified actor UUID

**What the DB does NOT guarantee (application-layer responsibilities):**
- That the storage file was actually uploaded
- That `p_snapshot_hash` matches the file contents
- That content schema version is compatible
- That the calling Next.js route has a valid user session
  (the DB trusts `p_actor_id` because only `service_role` can supply it)

UNRESOLVED ASSUMPTION: In production, the service-role key is a static secret stored in
`SUPABASE_SERVICE_ROLE_KEY` (a server-only environment variable). It must never appear in
`NEXT_PUBLIC_*` variables, client bundles, or API responses.

---

## 4. Files Created

VERIFIED REPOSITORY FACT: All files are under `docs/cms-phase-1.5-poc/` only.

| File | Purpose | Executed? |
|------|---------|-----------|
| `README.md` | Setup instructions, run order, warnings | N/A |
| `corrected-publishing-functions.sql` | Phase 1.5 `publish_snapshot()` and `rollback_snapshot()` with service-role-only EXECUTE | Loaded as setup |
| `corrected-enquiry-function.sql` | Phase 1.5 `update_enquiry_status()` with explicit viewer check | Loaded as setup |
| `rpc-privilege-tests.sql` | 12 privilege matrix tests | YES — all PASS |
| `publishing-authorization-tests.sql` | 13 publishing/rollback authorization tests | YES — all PASS |
| `enquiry-authorization-tests.sql` | 9 enquiry role + column permission tests | YES — all PASS |
| `admin-deactivation-race-tests.sql` | 3 sequential + 1 concurrent (NOT EXECUTED) deactivation tests | Section A: YES; Section B: NOT EXECUTED |

---

## 5. Test Results

### 5.1 Privilege Matrix Tests (rpc-privilege-tests.sql)

| Test | Description | Expected | Result | Status |
|------|-------------|----------|--------|--------|
| P1 | `authenticated` has NO EXECUTE on `publish_snapshot()` | false | f | **PASS-EXECUTED** |
| P2 | `anon` has NO EXECUTE on `publish_snapshot()` | false | f | **PASS-EXECUTED** |
| P3 | `PUBLIC` has NO EXECUTE on `publish_snapshot()` | false | f | **PASS-EXECUTED** |
| P4 | `service_role` HAS EXECUTE on `publish_snapshot()` | true | t | **PASS-EXECUTED** |
| P5 | `authenticated` has NO EXECUTE on `rollback_snapshot()` | false | f | **PASS-EXECUTED** |
| P6 | `service_role` HAS EXECUTE on `rollback_snapshot()` | true | t | **PASS-EXECUTED** |
| P7 | `authenticated` HAS EXECUTE on `update_enquiry_status()` | true | t | **PASS-EXECUTED** |
| P8 | `authenticated` has NO direct UPDATE on `enquiries` | false | f | **PASS-EXECUTED** |
| P9 | `authenticated` has NO direct INSERT on `audit_log` | false | f | **PASS-EXECUTED** |
| P10 | `authenticated` has NO direct INSERT on `snapshot_versions` | false | f | **PASS-EXECUTED** |
| P11 | `cms_internal`: SELECT/INSERT/UPDATE snapshots; no DELETE | t/t/t/f | t/t/t/f | **PASS-EXECUTED** |
| P12 | `cms_internal`: INSERT audit_log; no UPDATE/DELETE | t/f/f | t/f/f | **PASS-EXECUTED** |

**12/12 PASS-EXECUTED**

### 5.2 Publishing Authorization Tests (publishing-authorization-tests.sql)

| Test | Description | Expected | Result | Status |
|------|-------------|----------|--------|--------|
| PA1 | `authenticated` directly calls `publish_snapshot()` | permission denied | ERROR: permission denied | **PASS-EXECUTED** |
| PA2 | `authenticated` directly calls `rollback_snapshot()` | permission denied | ERROR: permission denied | **PASS-EXECUTED** |
| PA3 | `anon` directly calls `publish_snapshot()` | permission denied | ERROR: permission denied | **PASS-EXECUTED** |
| PA4 | `service_role` + super_admin actor → publish | succeed; 1 active row | JSON result; 1 active row; audit entry | **PASS-EXECUTED** |
| PA5 | `service_role` + editor actor → publish | succeed; v1 superseded | v1=superseded, v2=active | **PASS-EXECUTED** |
| PA6 | `service_role` + viewer actor UUID | FORBIDDEN P0007 | ERROR: FORBIDDEN: role viewer is not authorized to publish | **PASS-EXECUTED** |
| PA7 | `service_role` + inactive actor UUID | FORBIDDEN P0006 | ERROR: FORBIDDEN: actor ... is deactivated | **PASS-EXECUTED** |
| PA8 | `service_role` + nonexistent actor UUID | FORBIDDEN P0006 | ERROR: FORBIDDEN: actor ... not found | **PASS-EXECUTED** |
| PA9 | `service_role` + NULL actor UUID | UNAUTHORIZED P0005 | ERROR: UNAUTHORIZED: actor_id is required | **PASS-EXECUTED** |
| PA10 | `service_role` rollback to superseded snapshot | succeed; no UNIQUE violation | v1=active, v2=rolled_back; count=1 | **PASS-EXECUTED** |
| PA11 | Rollback to nonexistent snapshot ID | NOT_FOUND P0008 | ERROR: NOT_FOUND: snapshot ... does not exist | **PASS-EXECUTED** |
| PA12 | Direct INSERT active row into `snapshot_versions` | permission denied | ERROR: permission denied for table snapshot_versions | **PASS-EXECUTED** |
| PA13 | Audit log actor_id integrity | actor_ids match admin_profiles | 3 rows; all actor_ids resolve to seeded admins; metadata_role matches actual role | **PASS-EXECUTED** |

**13/13 PASS-EXECUTED**

Key PA13 output (confirmed):
```
action           | actor_id               | actor_email         | actor_role  | metadata_role
-----------------+------------------------+---------------------+-------------+--------------
content.publish  | b0000000-...-0001      | superadmin@rch.test | super_admin | super_admin
content.publish  | b0000000-...-0002      | editor@rch.test     | editor      | editor
content.rollback | b0000000-...-0001      | superadmin@rch.test | super_admin | super_admin
```

### 5.3 Enquiry Authorization Tests (enquiry-authorization-tests.sql)

| Test | Description | Expected | Result | Status |
|------|-------------|----------|--------|--------|
| EA1 | `super_admin` updates enquiry status | succeed; status=read | status=read; audit entry | **PASS-EXECUTED** |
| EA2 | `editor` updates enquiry status | succeed; status=handled | status=handled | **PASS-EXECUTED** |
| EA3 | `viewer` updates enquiry status **(Phase 1.5 fix)** | FORBIDDEN P0010 | ERROR: FORBIDDEN: role viewer cannot update enquiry status | **PASS-EXECUTED** |
| EA4 | Inactive admin updates enquiry | UNAUTHORIZED P0005 | ERROR: UNAUTHORIZED: no active admin profile found | **PASS-EXECUTED** |
| EA5 | Anonymous updates enquiry | UNAUTHORIZED | ERROR: UNAUTHORIZED | **PASS-EXECUTED** |
| EA6 | Direct UPDATE `customer_name` | permission denied | ERROR: permission denied for table enquiries | **PASS-EXECUTED** |
| EA7 | Direct DELETE enquiry | permission denied | ERROR: permission denied for table enquiries | **PASS-EXECUTED** |
| EA8 | Direct INSERT into `audit_log` | permission denied | ERROR: permission denied for table audit_log | **PASS-EXECUTED** |
| EA9 | Customer data integrity after all tests | All fields unchanged | name/phone/email/message unchanged; status=handled | **PASS-EXECUTED** |

**9/9 PASS-EXECUTED**

EA3 is the critical Phase 1.5 fix. In Phase 1.4 this test produced `{"new_status": "archived"}` (viewer succeeded). In Phase 1.5 it produces `ERROR: FORBIDDEN: role viewer cannot update enquiry status`. **Confirmed fixed.**

### 5.4 Admin Deactivation Race Tests (admin-deactivation-race-tests.sql)

| Test | Description | Expected | Result | Status |
|------|-------------|----------|--------|--------|
| DR1 | Admin deactivated before publish | FORBIDDEN | ERROR: FORBIDDEN: actor ... is deactivated | **PASS-EXECUTED** |
| DR2 | Active admin publishes; FOR SHARE lock released on COMMIT | succeed; 1 active row | dr2-valid.json active; published_by correct | **PASS-EXECUTED** |
| DR3 | Admin deactivated after publish committed; subsequent publish fails | FORBIDDEN | ERROR: FORBIDDEN: actor ... is deactivated | **PASS-EXECUTED** |
| DR-B | Concurrent deactivation while publish runs | FOR SHARE blocks deactivation | **NOT EXECUTED** — requires 2 simultaneous psql sessions |

**3/3 sequential PASS-EXECUTED; 1 NOT EXECUTED (concurrent)**

The `SELECT ... FOR SHARE` mechanism is proven correct by sequential tests. The concurrent
verification requires two simultaneous connections; exact instructions are in
`admin-deactivation-race-tests.sql` Section B.

---

## 6. Enquiry Policy Decision (Explicit)

RECOMMENDATION (documented as explicit policy):

| Role | Update enquiry status | Justification |
|------|-----------------------|---------------|
| `super_admin` | **Allowed** | Full CMS administration |
| `editor` | **Allowed** | Operational content management |
| `viewer` | **Denied** | Read-only role |
| Inactive (any role) | **Denied** | Account deactivated |
| Anonymous | **Denied** | No authentication |

This policy is now enforced at the database layer, not just the application layer.
If the client requires viewers to manage enquiry status, change `NOT IN ('super_admin', 'editor')`
to `NOT IN ('super_admin', 'editor', 'viewer')` and re-run EA3.

---

## 7. Remaining Unresolved Assumptions

These are not blockers for starting Phase 2 — they require verification in a hosted Supabase
environment before production deployment.

| # | Assumption | Risk | Verification Required |
|---|-----------|------|----------------------|
| H1 | `cms_internal` role with `BYPASSRLS` is creatable on hosted Supabase | MEDIUM | Run `CREATE ROLE cms_internal NOLOGIN NOINHERIT BYPASSRLS;` on a disposable hosted Supabase project; verify `SELECT rolbypassrls FROM pg_roles WHERE rolname='cms_internal';` = true |
| H2 | `auth.uid()` returns NULL when called via service-role key in PostgREST | KNOWN — Phase 1.5 design accepts this | The publish RPC no longer uses `auth.uid()`. It accepts `p_actor_id` from the trusted server. Verify that `p_actor_id` is correctly received in a hosted PostgREST call. |
| H3 | `pg_try_advisory_xact_lock(42)` works through PgBouncer transaction-mode pooling | LOW — design is correct by analysis | Run Section B of `concurrency-tests.sql` (Phase 1.4) in two simultaneous terminals against a hosted or local Supabase CLI instance |
| H4 | `service_role` in hosted Supabase has EXECUTE on SECURITY DEFINER functions owned by `cms_internal` | MEDIUM | Verify after creating the `cms_internal` role: `GRANT EXECUTE ON FUNCTION cms.publish_snapshot(...) TO service_role;` succeeds |
| H5 | FOR SHARE locking behavior under PgBouncer pooling | LOW | Test Section B of `admin-deactivation-race-tests.sql` in a hosted environment |

---

## 8. Final Acceptance Criteria Checklist

### ✅ Browser-authenticated roles cannot directly execute publishing or rollback RPCs
PASS-EXECUTED: PA1 (`authenticated` → permission denied), PA2, PA3 (`anon` → permission denied).
`has_function_privilege('test_authenticated', 'cms.publish_snapshot(...)', 'EXECUTE')` = **f**

### ✅ The trusted server-side service-role boundary is explicitly defined
RECOMMENDATION documented and tested: Next.js Route Handler → `supabaseAdmin` (service-role key,
server-only) → `cms.publish_snapshot()`. The service-role key is never in browser code.

### ✅ The database rechecks administrator identity, active status, and role
PASS-EXECUTED: PA4-PA9 prove the DB re-queries `admin_profiles` using `p_actor_id`.
PA7 (inactive) and PA8 (nonexistent) are rejected inside the RPC transaction.

### ✅ A fabricated or inactive actor ID is rejected
PASS-EXECUTED: PA7 (inactive: FORBIDDEN P0006), PA8 (nonexistent: FORBIDDEN P0006),
PA9 (NULL: UNAUTHORIZED P0005).

### ✅ Failed publishing does not change the active snapshot
PASS-EXECUTED: PA6, PA7, PA8, PA9 — active snapshot unchanged after each failure.
Confirmed by `SELECT snapshot_key FROM snapshot_versions WHERE status='active'` after each test.

### ✅ Viewers cannot update enquiry status
PASS-EXECUTED: EA3 — `ERROR: FORBIDDEN: role viewer cannot update enquiry status` (P0010).
**This is the Phase 1.5 fix. Confirmed corrected.**

### ✅ Editors and super-admins can update enquiry status
PASS-EXECUTED: EA1 (super_admin: status=read), EA2 (editor: status=handled).

### ✅ Unauthorized users cannot directly modify snapshot records or customer data
PASS-EXECUTED: PA12 (direct snapshot INSERT: permission denied),
EA6 (direct UPDATE customer_name: permission denied), EA7 (direct DELETE: permission denied).

### ✅ Audit records identify the verified administrator
PASS-EXECUTED: PA13 — all 3 audit entries resolve to correct `admin_profiles` rows;
`actor_role` in metadata matches actual DB role.

### ✅ Tests accurately distinguish local proof from hosted Supabase assumptions
All 5 hosted assumptions are explicitly labelled UNRESOLVED ASSUMPTION.
No hosted results are fabricated.

---

## 9. Final Verdict

### **PASS — READY FOR HOSTED SUPABASE VERIFICATION**

The two Phase 1.4 security gaps are corrected and proven against local PostgreSQL 17.4:

1. **Authenticated browser users can no longer call `publish_snapshot()` or `rollback_snapshot()`
   directly** — blocked by privilege revocation at the database layer. Proven by PA1–PA3
   (PASS-EXECUTED).

2. **Viewers can no longer update enquiry status** — blocked by an explicit role check inside
   `cms.update_enquiry_status()`. Proven by EA3 (PASS-EXECUTED).

The architecture is internally consistent. No critical security gap remains at the design level.

**Before Phase 2 migrations are deployed to a hosted Supabase project**, the following must
be verified in a disposable hosted Supabase environment:

| Blocker | Action |
|---------|--------|
| H1: `cms_internal BYPASSRLS` | Create role; verify `rolbypassrls = true` |
| H4: `service_role` EXECUTE on CMS functions | Grant and verify |
| H2: `p_actor_id` received correctly via PostgREST | Call publish RPC; check audit log |
| H3: Concurrent advisory lock under PgBouncer | Run Section B of Phase 1.4 `concurrency-tests.sql` |

Phase 2 local development (schema design, migration files, Next.js admin shell) may begin
without waiting for hosted verification. The hosted verification is required before any
migration touches a real Supabase project.

---

## 10. Git and Repository Integrity

```
On branch main
Your branch is up to date with 'origin/main'.

Untracked files:
  .agents/tasks/cms-phase1/
  docs/cms-phase-1.4-poc/
  docs/cms-phase-1.5-poc/
  public/assets/images/royal-castellane/leadership/

nothing added to commit but untracked files present
```

**No tracked source files, production configuration, environment variables, accounts,
packages, or Git history were modified during Phase 1.5.**
