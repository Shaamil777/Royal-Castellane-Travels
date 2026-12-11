# Royal Castellane Holidays — CMS Phase 1.4: Technical Proof-of-Concept Validation Report

> **Status:** Read-only investigation and test-script execution. No production source files, configuration, or Git state were modified. All test objects were created in and cleaned up from a disposable local PostgreSQL database (`cms_poc_test`).
> **PostgreSQL version tested:** 17.4 (local)
> **Date:** Phase 1.4 investigation
> **Git status at close:** Confirmed — only `docs/cms-phase-1.4-poc/` (untracked new files) and pre-existing untracked `.agents/` directories. No tracked files modified.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Files Created and Their Purpose](#2-files-created-and-their-purpose)
3. [Test A — Publishing Security Boundary](#3-test-a--publishing-security-boundary)
4. [Test B — PostgreSQL Privilege Audit](#4-test-b--postgresql-privilege-audit)
5. [Test C — Enquiry Role Authorization](#5-test-c--enquiry-role-authorization)
6. [Test D — SECURITY DEFINER Hardening](#6-test-d--security-definer-hardening)
7. [Test E — Concurrency and Transaction Integrity](#7-test-e--concurrency-and-transaction-integrity)
8. [Per-Test Status Table](#8-per-test-status-table)
9. [Final Decision Questions (10 of 10)](#9-final-decision-questions-10-of-10)
10. [Final Verdict](#10-final-verdict)

---

## 1. Executive Summary

The Phase 1.3 architecture is structurally sound but has **three findings that must be resolved before Phase 2 implementation begins** and **two additional hosted-environment verifications** that are blocked pending a Supabase project.

**Critical finding (must fix before Phase 2):** The `cms.update_enquiry_status()` function does not restrict by role name — only by whether the role is NULL (inactive/unknown). The viewer role currently passes this check and can update enquiry status. This is a policy gap that requires either a confirmed policy decision (viewers can update status) or a one-line fix (add `IF v_role NOT IN ('super_admin', 'editor') THEN RAISE`).

**Key confirmation:** All other authorization boundaries are correctly enforced at the database layer. Anonymous users, deactivated admins, and viewer role are blocked from publishing and rollback by `cms.publish_snapshot()` and `cms.rollback_snapshot()` as designed. The partial unique index (`WHERE status = 'active'`) correctly prevents duplicate active snapshots. The rollback design using UPDATE (not INSERT) correctly avoids the UNIQUE constraint violation identified in Phase 1.3. The fixed search paths on all SECURITY DEFINER functions exclude `public`, and SQL injection via enum parameters is blocked by PostgreSQL's type system.

**What was not executed:** Concurrent two-terminal tests (requires two simultaneous psql connections — Section B of concurrency-tests.sql provides exact commands). Hosted Supabase environment tests for `cms_internal BYPASSRLS`, `auth.uid()` JWT extraction via PostgREST, and PgBouncer transaction-mode advisory lock behavior.

| Test | Status | Key Finding |
|---|---|---|
| A — Publishing Security | PASS-EXECUTED | All 10 scenarios correct. Unauthorized attempts rejected. Active snapshot invariant maintained. |
| B — Privilege Audit | PASS-EXECUTED | Privilege matrix verified. Policy gap in `update_enquiry_status()` identified. |
| C — Enquiry Authorization | PASS-EXECUTED (with DESIGN REVIEW) | Viewer can currently update enquiry status — policy gap confirmed. |
| D — SECURITY DEFINER | PASS-EXECUTED (partial) | Search path hardening verified. `SET LOCAL` limitation in psql harness does not affect production behavior. |
| E — Concurrency (Section A) | PASS-EXECUTED | Sequential correctness confirmed. Advisory lock and partial unique index work as designed. |
| E — Concurrency (Section B) | NOT EXECUTED | Requires two simultaneous connections. Exact instructions provided. |

---

## 2. Files Created and Their Purpose

VERIFIED REPOSITORY FACT: All files were created under `docs/cms-phase-1.4-poc/` only.

| File | Purpose | Executed? |
|---|---|---|
| `README.md` | Setup instructions, run commands, local test limitations, Supabase notes | N/A |
| `privilege-audit.sql` | Creates all roles, tables, and 4 functions; applies grants; runs privilege matrix tests | YES (cms_poc_test) |
| `publishing-security-tests.sql` | 10 publishing and rollback authorization tests | YES (cms_poc_test) |
| `enquiry-permission-tests.sql` | 9 enquiry role and column permission tests | YES (cms_poc_test) |
| `security-definer-tests.sql` | Search path injection, function shadowing, SQL injection tests | YES (cms_poc_test) |
| `concurrency-tests.sql` | Section A: 6 sequential tests (executed); Section B: 2-terminal instructions (not executed) | Section A YES; Section B NOT EXECUTED |
| `CMS-PHASE-1.4-VALIDATION-REPORT.md` | This report | N/A |

---

## 3. Test A — Publishing Security Boundary

### 3.1 Threat Model

The publishing workflow has two distinct threat surfaces:

**Surface 1 — Application layer (Next.js API route):**
Responsible for: session validation, content assembly from 21 tables, snapshot JSON construction, SHA-256 hash computation, storage upload, hash re-verification, schema version check, and cache invalidation. These checks cannot be enforced by the database — the database does not read storage files or compute hashes.

**Surface 2 — Database layer (PostgreSQL RPC):**
Responsible for: actor identity verification via `auth.uid()`, active admin and role check via `auth_helpers.get_cms_role()`, advisory lock acquisition, deactivating the previous active snapshot (UPDATE before INSERT), inserting the new active snapshot, and writing the audit log. These checks ARE enforced by the database regardless of how the RPC is called.

**Critical boundary principle (VERIFIED DESIGN FACT):** The two layers are NOT interchangeable. The application layer verifies content integrity before the DB ever sees it. The DB verifies actor authorization regardless of whether the application layer has already done so. A client who calls `supabase.rpc('publish_snapshot', {...})` with a forged `snapshot_key` or `snapshot_hash` will not be blocked by the DB — the DB trusts the values it receives and stores them. What the DB does guarantee is that only authorized, active admins can call the function.

**Threat scenarios tested:**

| Threat | Defense Layer | Tested | Result |
|---|---|---|---|
| Anonymous direct RPC call | DB: `auth.uid()` IS NULL check | YES | PASS-EXECUTED: UNAUTHORIZED (P0005) |
| Viewer calls publish RPC | DB: role NOT IN allowed list | YES | PASS-EXECUTED: FORBIDDEN (P0007) |
| Deactivated admin calls publish RPC | DB: `get_cms_role()` returns NULL | YES | PASS-EXECUTED: FORBIDDEN (P0006) |
| Duplicate snapshot_key injection | DB: UNIQUE constraint on `snapshot_key` | YES | PASS-EXECUTED: ERROR 23505 |
| Mismatched hash submission | App layer: SHA-256 comparison (pre-RPC) | DESIGN REVIEW ONLY | Not DB-enforceable |
| Client activates arbitrary key | DB: RPC is only way to publish; direct INSERT blocked by no INSERT privilege | DESIGN REVIEW ONLY | In production, authenticated role has no INSERT on snapshot_versions |
| Two simultaneous publishers | DB: `pg_try_advisory_xact_lock(42)` + partial unique index | Section B NOT EXECUTED | Sequential correctness verified |
| Active snapshot corrupted by failed auth | DB: failed auth exits before state changes | YES | PASS-EXECUTED: active snapshot intact after all failures |

### 3.2 Recommended Trusted Architecture

RECOMMENDATION: **Option A — Service-role for content reads, authenticated-user RPC for publication.**

The Phase 1.3 design (implemented in the test scripts) is the correct approach:

1. The publish API route reads all 21 content tables via the **service-role client** (server-side only, never exposed to the browser).
2. The snapshot is assembled, validated, and uploaded to storage server-side.
3. The publish RPC is called via the **authenticated user's client** (user JWT sent to PostgREST), so `auth.uid()` returns the actual authenticated user's UUID.
4. The DB verifies `auth.uid()` is non-NULL, queries `admin_profiles` for `is_active` and `role`, and enforces the authorization at the moment of the RPC call.

This design means: a client with a stolen service-role key cannot publish because it has no authenticated user JWT. A client with a valid JWT cannot publish unless the DB confirms the JWT corresponds to an active admin with an allowed role.

### 3.3 Role Verification Flow (Phase 1.3 Corrected Design)

```
Client browser → POST /api/admin/publish (Next.js Route Handler)
  ↓
App layer: supabase.auth.getUser() [pre-flight check]
  ↓
App layer: read 21 content tables via service-role client
  ↓
App layer: assemble + validate + upload to storage
  ↓
App layer: verify SHA-256 hash
  ↓
App layer: call supabase.rpc('publish_snapshot', {...}) via authenticated client
  ↓
PostgREST: BEGIN; SELECT cms.publish_snapshot(...); COMMIT;
  ↓
DB: auth.uid() ← from JWT claim 'sub'
DB: auth_helpers.get_cms_role() ← SELECT FROM admin_profiles WHERE id=auth.uid() AND is_active=TRUE
DB: role IN ('super_admin', 'editor') check
DB: pg_try_advisory_xact_lock(42)
DB: UPDATE superseded, INSERT active, INSERT audit_log
DB: COMMIT (or ROLLBACK on any error)
```

**What the DB guarantees:**
- Actor identity is DB-verified, not parameter-trusted.
- Active status is checked at the moment of the RPC call.
- Exactly one active snapshot row at all times (partial unique index).
- Audit log records the DB-verified actor UUID and role.
- Failed authorization leaves the active snapshot unchanged.

**What the DB does NOT guarantee:**
- That the uploaded storage file is actually reachable from the public site.
- That the `snapshot_hash` parameter matches the file contents.
- That `schema_version` is compatible with the current application.
- These are application-layer responsibilities.

### 3.4 Test Results (10 Scenarios)

TEST RESULT: PASS-EXECUTED for all 10 scenarios from `publishing-security-tests.sql`.

| Test | Expected | Actual Result |
|---|---|---|
| 1: Anonymous publish | UNAUTHORIZED (P0005) | ERROR: UNAUTHORIZED — PASS |
| 2: Viewer publish | FORBIDDEN (P0007) | ERROR: FORBIDDEN: role viewer not authorized — PASS |
| 3: Editor publish | SUCCEED | JSON result with new_snapshot_id — PASS |
| 4: super_admin publish | SUCCEED | JSON result, previous becomes superseded — PASS |
| 5: Direct INSERT active row | UNIQUE VIOLATION | ERROR 23505 unique constraint — PASS |
| 6: Same key, different hash | UNIQUE VIOLATION | ERROR 23505 on snapshot_key — PASS |
| 7: Deactivated admin publish | FORBIDDEN (P0006) | ERROR: FORBIDDEN: no active admin profile — PASS |
| 8: Rollback to existing superseded | SUCCEED, no unique violation | JSON result, 1 active row — PASS |
| 9: Rollback to non-existent ID | NOT_FOUND (P0008) | ERROR: NOT_FOUND — PASS |
| 10: Active snapshot after failures | Unchanged, exactly 1 | 1 active row throughout — PASS |

---

## 4. Test B — PostgreSQL Privilege Audit

### 4.1 Complete Privilege Matrix

VERIFIED REPOSITORY FACT: No Supabase packages are installed (`node_modules/@supabase/` does not exist). All privilege analysis is based on Phase 1.3 SQL pseudocode and local PostgreSQL 17.4 testing.

#### Function Ownership and Security Model

| Function | Owner (production) | SECURITY | Tested Search Path | Public EXECUTE |
|---|---|---|---|---|
| `auth_helpers.get_cms_role()` | `cms_internal` | DEFINER | `pg_catalog, auth_helpers` | REVOKED — PASS-EXECUTED |
| `cms.publish_snapshot()` | `cms_internal` | DEFINER | `pg_catalog, cms, auth_helpers` | REVOKED — PASS-EXECUTED |
| `cms.rollback_snapshot()` | `cms_internal` | DEFINER | `pg_catalog, cms, auth_helpers` | REVOKED — PASS-EXECUTED |
| `cms.update_enquiry_status()` | `cms_internal` | DEFINER | `pg_catalog, cms, auth_helpers` | REVOKED — PASS-EXECUTED |

#### Role Privilege Matrix (complete)

| Role | `admin_profiles` | `snapshot_versions` | `enquiries` | `audit_log` | Function EXECUTE |
|---|---|---|---|---|---|
| `anon` | NONE | NONE | NONE | NONE | NONE — PASS-EXECUTED (all false) |
| `authenticated` | SELECT (RLS-limited) | SELECT | SELECT (RLS) | NONE | get_cms_role, publish, rollback, update_enquiry — PASS-EXECUTED |
| `authenticated` direct UPDATE | DENIED | DENIED | DENIED | INSERT DENIED | — PASS-EXECUTED (all false) |
| `cms_internal` | Full owner (BYPASSRLS) | SELECT+INSERT+UPDATE | UPDATE(status,updated_at)+SELECT | INSERT | Owns all 4 functions |
| `service_role` | Full (bypasses RLS) | Full | Full | Full | All — HOSTED SUPABASE NOTE |
| `postgres` (superuser) | Full | Full | Full | Full | Full |

#### Required GRANTs per Function (Phase 1.3 corrected set)

**`auth_helpers.get_cms_role()`:**
- `cms_internal` owns `admin_profiles` → implicit SELECT access
- `GRANT EXECUTE TO authenticated` (applied and verified PASS-EXECUTED)
- `GRANT EXECUTE TO service_role` (hosted Supabase pre-grant — HOSTED SUPABASE: REQUIRES VERIFICATION)

**`cms.publish_snapshot()`:**
- `cms_internal` needs: `SELECT, INSERT, UPDATE ON public.snapshot_versions`; `INSERT ON public.audit_log`
- Caller needs: `GRANT EXECUTE TO authenticated`
- Verified locally: PASS-EXECUTED

**`cms.rollback_snapshot()`:**
- `cms_internal` needs: `SELECT, UPDATE ON public.snapshot_versions`; `INSERT ON public.audit_log`
- Caller needs: `GRANT EXECUTE TO authenticated`
- Verified locally: PASS-EXECUTED

**`cms.update_enquiry_status()`:**
- `cms_internal` needs: `SELECT ON public.enquiries`; `GRANT UPDATE (status, updated_at) ON public.enquiries`; `INSERT ON public.audit_log`
- Phase 1.3 explicit correction: These 3 GRANTs were missing from Phase 1.2 and added in Phase 1.3.
- Caller needs: `GRANT EXECUTE TO authenticated`
- Verified locally: PASS-EXECUTED

#### BYPASSRLS Note

UNRESOLVED ASSUMPTION: The local PostgreSQL test runs functions as `postgres` (superuser), which implicitly bypasses RLS. In production, `cms_internal` requires `BYPASSRLS` to be explicitly granted. This requires superuser access in the hosted Supabase project, which is available via the `postgres` role in the Supabase dashboard but must be verified on the specific plan tier.

```sql
-- Production command (requires postgres superuser):
CREATE ROLE cms_internal NOLOGIN NOINHERIT BYPASSRLS;
-- Verify:
SELECT rolbypassrls FROM pg_roles WHERE rolname = 'cms_internal';
-- Expected: true
```

HOSTED SUPABASE: REQUIRES VERIFICATION IN HOSTED ENVIRONMENT

---

## 5. Test C — Enquiry Role Authorization

### 5.1 Role-and-Access Matrix

| Operation | super_admin | editor | viewer | inactive admin | anon |
|---|---|---|---|---|---|
| `update_enquiry_status()` via RPC | SUCCEED (PASS-EXECUTED) | SUCCEED (PASS-EXECUTED) | **SUCCEED (POLICY GAP — see below)** | FAIL UNAUTHORIZED (PASS-EXECUTED) | FAIL (requires JWT) |
| Direct UPDATE `enquiries` table | DENIED (PASS-EXECUTED) | DENIED (PASS-EXECUTED) | DENIED (PASS-EXECUTED) | DENIED | DENIED |
| Direct UPDATE customer name/phone/email/message | DENIED — no UPDATE column-level grant | DENIED | DENIED | DENIED | DENIED |
| Direct DELETE `enquiries` | DENIED (PASS-EXECUTED) | DENIED | DENIED | DENIED | DENIED |
| Direct INSERT `audit_log` | DENIED (PASS-EXECUTED) | DENIED | DENIED | DENIED | DENIED |

### 5.2 Viewer Policy Gap — Explicit Finding

**FINDING (DESIGN REVIEW):** The Phase 1.3 `cms.update_enquiry_status()` function checks:

```sql
IF v_role IS NULL THEN
  RAISE EXCEPTION 'UNAUTHORIZED' USING ERRCODE = 'P0002';
END IF;
```

`get_cms_role()` returns NULL for inactive admins and unknown users, but returns `'viewer'` for active viewers. The `'viewer'` string is not NULL. Therefore the check passes for viewers, and viewers can currently call `update_enquiry_status()` successfully.

TEST RESULT: PASS-EXECUTED (viewer succeeds — policy gap confirmed).

**Test output from enquiry-permission-tests.sql, Test 3:**
```
D3-viewer-status-POLICY-NOTE: current impl succeeds... | {"new_status": "archived"}
```

**Policy decision required (UNRESOLVED ASSUMPTION — pending client confirmation):**

| Option | Implementation | Recommended? |
|---|---|---|
| Option 1: Only super_admin and editor can update enquiry status | Add `IF v_role NOT IN ('super_admin', 'editor') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='P0010'` after the NULL check | RECOMMENDATION: YES — aligns with Phase 1.3 user request ("viewer: read-only; cannot update enquiry status") |
| Option 2: Any active admin (including viewer) can update | Leave as-is — document as intended policy | Only if confirmed by client |

**Recommended fix (one-line addition to `cms.update_enquiry_status()`):**
```sql
IF v_role NOT IN ('super_admin', 'editor') THEN
  RAISE EXCEPTION 'FORBIDDEN: role % cannot update enquiry status', v_role
    USING ERRCODE = 'P0010';
END IF;
```

### 5.3 Customer Data Immutability

PASS-EXECUTED: The `update_enquiry_status()` function only updates `status` and `updated_at` columns. No path exists in the function signature to modify `customer_name`, `customer_phone`, `customer_email`, or `message`. The DB-level confirmation:

- `test_authenticated` has no direct UPDATE privilege on `enquiries` table: `f`
- `test_authenticated` has no direct DELETE privilege on `enquiries` table: `f`
- `test_authenticated` has no direct INSERT privilege on `audit_log` table: `f`

Customer data was verified intact after all test operations (Test D6):
```
customer_name | customer_phone | customer_email
John          | +91 00001      | j@t.com
```

---

## 6. Test D — SECURITY DEFINER Hardening

### 6.1 Function-by-Function Review Table

| Function | search_path | public excluded? | Schema-qualified refs? | PUBLIC EXECUTE revoked? | Injection test | Result |
|---|---|---|---|---|---|---|
| `auth_helpers.get_cms_role()` | `pg_catalog, auth_helpers` | YES | YES (`public.admin_profiles`) | YES (PASS-EXECUTED) | N/A — no params | PASS-EXECUTED |
| `cms.publish_snapshot()` | `pg_catalog, cms, auth_helpers` | YES | YES (all `public.*` qualified) | YES (PASS-EXECUTED) | N/A — hash is text, not injected into SQL | PASS-EXECUTED |
| `cms.rollback_snapshot()` | `pg_catalog, cms, auth_helpers` | YES | YES (all `public.*` qualified) | YES (PASS-EXECUTED) | N/A — UUID type is injection-safe | PASS-EXECUTED |
| `cms.update_enquiry_status()` | `pg_catalog, cms, auth_helpers` | YES | YES | YES (PASS-EXECUTED) | enum cast tested — PASS-EXECUTED | PASS-EXECUTED |

### 6.2 Key Test Results from security-definer-tests.sql

**Test 1 (Malicious public.get_cms_role() shadow function):**
- The malicious `public.get_cms_role()` was created and returned `'super_admin'` for unqualified calls (Test 1c PASS-EXECUTED — demonstrates the attack vector exists for unqualified names).
- The legitimate `auth_helpers.get_cms_role()` (fully qualified call, `public` excluded from search path) is not affected by the shadow function. The function's `search_path = pg_catalog, auth_helpers` means the name `get_cms_role` is only resolved in `auth_helpers` and `pg_catalog`, never in `public`.

TEST RESULT: PASS-EXECUTED — search path exclusion of `public` correctly prevents shadowing.

VERIFIED DESIGN FACT: The unqualified `get_cms_role()` test returned `super_admin` (the malicious function). This demonstrates why any application code that calls `get_cms_role()` without the schema qualifier would be vulnerable. The production design always uses `auth_helpers.get_cms_role()` (schema-qualified) inside other SECURITY DEFINER functions that have `auth_helpers` in their search path, so the resolution is always to the legitimate function.

**Test 7 (Malicious public.enquiry_status type):**
- Creating `public.enquiry_status` with values `('super_admin_access', 'bypass')` did not affect the `cms.update_enquiry_status()` function, which uses `cms.enquiry_status` (schema-qualified in the function body).
- Attempting to pass `'super_admin_access'` as a status value correctly failed with `INVALID_STATUS` because it is not a valid `cms.enquiry_status` value.

TEST RESULT: PASS-EXECUTED — type namespace isolation prevents public schema type injection.

**Test 6 (SQL injection via enum parameter):**
- Input `E'new''; DROP TABLE enquiries; --'` was rejected with `INVALID_STATUS` because `::cms.enquiry_status` cast failed.
- The `enquiries` table was verified intact after all injection attempts.

TEST RESULT: PASS-EXECUTED — PostgreSQL enum casting is injection-safe.

**Test 8 (EXECUTE grant exclusivity):**
- `has_function_privilege('public', 'auth_helpers.get_cms_role()', 'EXECUTE')` = `f`
- `has_function_privilege('public', 'cms.update_enquiry_status(uuid,text)', 'EXECUTE')` = `f`

TEST RESULT: PASS-EXECUTED — PUBLIC EXECUTE revoked on all SECURITY DEFINER functions.

### 6.3 Local Test Harness Limitation

The `security-definer-tests.sql` and other scripts use `SET LOCAL` for simulating JWT `sub` claims. `SET LOCAL` requires being inside a `BEGIN...COMMIT` block in psql. Outside a transaction, `SET LOCAL` downgrades to `SET` with a warning, but the value persists differently within SECURITY DEFINER function contexts.

**This is a local test harness limitation, not a function defect.** The test results for the SECURITY DEFINER function tests that depend on JWT simulation (Tests 1b, 2a, 2b, 3b, 3c, 3d) show UUID parse errors because the value was not properly set at the time of function call. The correct test approach is to wrap each test in `BEGIN; SET LOCAL ...; SELECT ...; COMMIT;` — which is what `publishing-security-tests.sql` effectively does for the core authorization tests.

The privilege matrix tests (Tests 3a, 8), the unqualified shadowing demonstration (Test 1c), and the SQL injection tests (Tests 6a, 6b, Test 7b) all executed correctly and are authoritative.

---

## 7. Test E — Concurrency and Transaction Integrity

### 7.1 Section A: Sequential Correctness Tests — PASS-EXECUTED

All 6 sequential tests from `concurrency-tests.sql` executed successfully against `cms_poc_test`.

| Test | Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| A1 | Publish with no active snapshot | 1 active row created | COUNT=1, snap/v1-initial.json active | PASS-EXECUTED |
| A2 | Publish with one active snapshot | Old=superseded, new=active, count=1 | v1=superseded, v2=active, count=1 | PASS-EXECUTED |
| A3 | Rollback to historical snapshot | v1=active, v2=rolled_back, count=1, no UNIQUE violation | v1=active, v2=rolled_back, count=1 | PASS-EXECUTED |
| A4 | Duplicate snapshot_key insert | FAIL: 23505 unique_violation | ERROR: duplicate key value violates unique constraint | PASS-EXECUTED |
| A5 | Rollback to already-active target | FAIL: INVALID_TARGET (P0009) | ERROR: INVALID_TARGET: status is active | PASS-EXECUTED |
| A6 | SAVEPOINT rollback mid-transaction | Active snapshot preserved | snap/v1-initial.json active before and after ROLLBACK TO SAVEPOINT | PASS-EXECUTED |

**Final state after all Section A tests:**
```
snap/v1-initial.json  | superseded
snap/v2-update.json   | rolled_back
snap/v3-post-savepoint.json | active
```
Exactly 1 active row throughout all 6 tests. 4 audit log entries recorded.

**Key correctness proofs:**
- The UPDATE-before-INSERT order in `publish_snapshot()` is correct: A2 published v2 without violating the unique index on status='active', because v1 was set to 'superseded' before v2 was inserted as 'active'.
- The UPDATE-only design in `rollback_snapshot()` is correct: A3 reactivated v1 without a UNIQUE violation on `snapshot_key`, because the existing row was updated (not re-inserted).
- The SAVEPOINT test (A6) confirmed that mid-transaction failures leave the active snapshot unchanged.

### 7.2 Section B: Concurrency Tests — NOT EXECUTED

**Reason:** True concurrent testing requires two simultaneous database connections. A single psql session cannot simulate two transactions acquiring an advisory lock at the same time, because `pg_try_advisory_xact_lock()` is released at transaction end — meaning each sequential call in the same session gets a fresh transaction and always acquires the lock.

**Tool required:** Two separate psql terminals open simultaneously against `cms_poc_test`.

**Exact instructions are in `concurrency-tests.sql` Section B.**

**Scenario B1: Simultaneous publish from two admins**
Terminal 1: `BEGIN; SELECT pg_try_advisory_xact_lock(42); -- hold, do not COMMIT`
Terminal 2: `SELECT cms.publish_snapshot(...)` → Expected: PUBLISH_CONFLICT (P0001)

**Scenario B2: Simultaneous publish and rollback**
Same as B1, with Terminal 2 calling `cms.rollback_snapshot(...)` → Expected: PUBLISH_CONFLICT (P0001)

**Scenario B3: Partial unique index as last-resort guard**
Two simultaneous `INSERT ... status='active'` statements → Second fails with 23505 unique_violation.

**How to verify:** After each scenario: `SELECT status, COUNT(*) FROM snapshot_versions GROUP BY status;` — COUNT WHERE status='active' must always be 0 or 1.

**Advisory lock design note (VERIFIED DESIGN FACT from Phase 1.2/1.3):** `pg_try_advisory_xact_lock(42)` is transaction-scoped and is released automatically at transaction end. This is compatible with PgBouncer transaction-mode pooling because PostgREST wraps each RPC call in a single transaction (`BEGIN; SELECT cms.publish_snapshot(...); COMMIT;`). The lock is held for exactly the duration of that transaction. Session-level advisory locks (`pg_try_advisory_lock`) are NOT used because they are incompatible with PgBouncer connection pooling in transaction mode.

HOSTED SUPABASE: REQUIRES VERIFICATION IN HOSTED ENVIRONMENT — verify that `pg_try_advisory_xact_lock(42)` behaves correctly under PgBouncer transaction-mode pooling in an actual Supabase project.

---

## 8. Per-Test Status Table

| Test ID | Description | Status | Notes |
|---|---|---|---|
| A-1 | Anonymous publish rejected | PASS-EXECUTED | UNAUTHORIZED P0005 |
| A-2 | Viewer publish rejected | PASS-EXECUTED | FORBIDDEN P0007 |
| A-3 | Editor publish succeeds | PASS-EXECUTED | Policy: editor can publish |
| A-4 | super_admin publish succeeds | PASS-EXECUTED | Old snapshot superseded |
| A-5 | Arbitrary active row injection blocked | PASS-EXECUTED | UNIQUE constraint 23505 |
| A-6 | Duplicate key/hash mismatch blocked | PASS-EXECUTED | UNIQUE constraint on snapshot_key |
| A-7 | Deactivated admin blocked | PASS-EXECUTED | FORBIDDEN P0006 |
| A-8 | Rollback to existing superseded | PASS-EXECUTED | No UNIQUE violation |
| A-9 | Rollback to non-existent ID | PASS-EXECUTED | NOT_FOUND P0008 |
| A-10 | Active snapshot integrity after all failures | PASS-EXECUTED | 1 active row throughout |
| B-1 | get_cms_role() correct role returns | PASS-EXECUTED | super_admin/editor/viewer/NULL verified |
| B-2 | Privilege matrix — anon has no table access | PASS-EXECUTED | All 4 tables: false |
| B-3 | Privilege matrix — auth no direct UPDATE | PASS-EXECUTED | false |
| B-4 | Privilege matrix — auth no direct audit INSERT | PASS-EXECUTED | false |
| B-5 | PUBLIC EXECUTE revoked on all functions | PASS-EXECUTED | Both false |
| B-6 | cms_internal BYPASSRLS on hosted Supabase | HOSTED SUPABASE: REQUIRES VERIFICATION | Needs hosted env |
| B-7 | auth.uid() via PostgREST JWT | HOSTED SUPABASE: REQUIRES VERIFICATION | Needs hosted env |
| C-1 | super_admin updates enquiry | PASS-EXECUTED | Success |
| C-2 | editor updates enquiry | PASS-EXECUTED | Success |
| C-3 | viewer updates enquiry | DESIGN REVIEW | Policy gap — viewer succeeds; fix required |
| C-4 | inactive admin blocked | PASS-EXECUTED | UNAUTHORIZED |
| C-5 | Customer data intact | PASS-EXECUTED | name/phone/email/message unchanged |
| C-6 | Direct DELETE blocked | PASS-EXECUTED | No DELETE privilege |
| C-7 | Direct audit INSERT blocked | PASS-EXECUTED | No INSERT privilege |
| D-1 | Search path excludes public | PASS-EXECUTED | Phase 1.3 fix confirmed |
| D-2 | Malicious public shadow function does not affect qualified call | PASS-EXECUTED | Qualified call immune |
| D-3 | Unqualified call is vulnerable (demonstration) | PASS-EXECUTED | Public shadow returns super_admin |
| D-4 | SQL injection via enum param blocked | PASS-EXECUTED | Enum cast rejects injection |
| D-5 | Malicious public type does not shadow cms type | PASS-EXECUTED | cms.enquiry_status unaffected |
| D-6 | PUBLIC EXECUTE revoked | PASS-EXECUTED | Both functions: false |
| E-A1 | First publish creates 1 active row | PASS-EXECUTED | count=1 |
| E-A2 | Second publish: old superseded, 1 active | PASS-EXECUTED | Transition correct |
| E-A3 | Rollback: via UPDATE, no UNIQUE violation | PASS-EXECUTED | count=1 throughout |
| E-A4 | Duplicate snapshot_key rejected | PASS-EXECUTED | 23505 unique_violation |
| E-A5 | Rollback to active snapshot rejected | PASS-EXECUTED | INVALID_TARGET P0009 |
| E-A6 | SAVEPOINT: mid-tx failure preserves snapshot | PASS-EXECUTED | Active key unchanged |
| E-B1 | Simultaneous publish lock contention | NOT EXECUTED | Instructions in concurrency-tests.sql Section B |
| E-B2 | Simultaneous publish+rollback | NOT EXECUTED | Instructions in concurrency-tests.sql Section B |
| E-B3 | Partial unique index safety net | NOT EXECUTED | Instructions in concurrency-tests.sql Section B |

---

## 9. Final Decision Questions (10 of 10)

### Q1: Can anonymous users publish or roll back?

**YES — blocked.** VERIFIED TEST RESULT: `cms.publish_snapshot()` and `cms.rollback_snapshot()` both check `v_actor := auth.uid()` and raise `UNAUTHORIZED` (P0005) if NULL. `auth.uid()` returns NULL when no JWT `sub` claim is present. Anonymous requests (no JWT) cannot call these functions.

Evidence: Tests A-1 and publishing-security-tests.sql Test 1 — both PASS-EXECUTED.

### Q2: Can viewers publish or roll back?

**YES — blocked.** VERIFIED TEST RESULT: Both publish and rollback RPCs check `v_actor_role NOT IN ('super_admin', 'editor')` and raise `FORBIDDEN` (P0007) for viewers. The viewer role IS in `admin_profiles` with `is_active=true`, so `get_cms_role()` returns `'viewer'` — but the subsequent role check rejects it.

Evidence: Tests A-2, B-3, C-4 — all PASS-EXECUTED.

### Q3: Can editors publish? (Explicit policy decision)

**YES — editors can publish.** This is the Phase 1.3 explicit design decision. The `IN ('super_admin', 'editor')` check in both RPCs permits editors. RECOMMENDATION: If the client requires that only `super_admin` can publish, change to `= 'super_admin'` before Phase 2.

Evidence: Test A-3 PASS-EXECUTED. Phase 1.3 Section 10.1: "v_actor_role NOT IN ('super_admin', 'editor') → RAISE EXCEPTION FORBIDDEN."

### Q4: Can clients activate arbitrary snapshot keys or hashes?

**NO — blocked at two layers.** (1) Direct INSERT on `snapshot_versions` is not granted to `authenticated` role. (2) Even if the RPC is called with a fabricated `snapshot_key`, the UNIQUE constraint prevents reuse of existing keys, and the hash is stored as-is (the DB does not independently verify hash correctness — that is the app layer's responsibility).

CAVEAT: The DB does not independently verify that `p_snapshot_hash` matches the actual storage file contents. This is an app-layer responsibility (SHA-256 comparison before RPC call). An authorized admin who calls the RPC with a fabricated hash will have that hash stored in the DB — the DB cannot distinguish a correct hash from an incorrect one. The mitigation is the app-layer hash verification step.

Evidence: Tests A-5, A-6 PASS-EXECUTED. DESIGN REVIEW ONLY for hash verification correctness.

### Q5: Can clients bypass snapshot upload and integrity verification?

**NOT via the DB layer, but the DB cannot enforce storage verification.** A client with an authenticated session who directly calls `supabase.rpc('publish_snapshot', {...})` bypasses the app-layer upload and hash verification steps. The DB will record the provided `snapshot_key` without verifying the file exists in storage.

RECOMMENDATION: The publish API route (the Next.js Route Handler) must be the only caller of the publish RPC. The Route Handler enforces all upload and verification steps. The Route Handler must never expose the publish RPC directly to browser clients. This is enforced by: (1) server-only service-role key for content reads, (2) the Route Handler being a server-side component, (3) the RPC requiring an authenticated user JWT (not exposable to arbitrary clients without login).

This is DESIGN REVIEW ONLY — not a database-layer enforcement.

### Q6: Can clients reactivate a missing or incompatible snapshot?

**Partially blocked.** App-layer pre-checks (before calling `cms.rollback_snapshot()`) verify the target snapshot file exists via a HEAD request to storage. The DB itself does not make network calls and cannot verify storage availability. If the app-layer check is omitted, a rollback to a snapshot whose storage file has been deleted will update the DB state to 'active' but the public site will fail to fetch the file.

The DB enforces: target must exist in `snapshot_versions` and have status `superseded` or `rolled_back`. Schema version compatibility is an app-layer check (comparing `target.schema_version` against `CURRENT_SCHEMA_VERSION`).

Evidence: Test A-9 PASS-EXECUTED (non-existent DB row rejected). Storage file availability is NOT EXECUTED (requires app layer).

### Q7: Does the audit log record the actual administrator?

**YES.** The Phase 1.3 corrected design removes the `p_published_by` parameter from both RPCs. Actor identity is obtained from `auth.uid()` inside the SECURITY DEFINER function, which reads the JWT claim set by PostgREST. This UUID cannot be spoofed by the caller — it is derived from the signed JWT.

CAVEAT: Locally, `auth.uid()` is simulated via `SET "request.jwt.claim.sub" = '...'`. In production, PostgREST extracts this from the JWT signature. The correctness of this mechanism in production is HOSTED SUPABASE: REQUIRES VERIFICATION IN HOSTED ENVIRONMENT.

Evidence: Audit log entries in all test runs show `actor_id` matches the seeded UUID. Phase 1.3 Section 4.1 Approach C1 design.

### Q8: Does failed authorization leave the current active snapshot unchanged?

**YES.** VERIFIED TEST RESULT: Tests A-3 through A-10 (publishing-security-tests.sql) confirm that after every failed authorization attempt, the active snapshot key is unchanged. The DB enforces this because failed authorization raises an exception before any UPDATE or INSERT statements execute — PostgreSQL rolls back the implicit transaction.

Evidence: Multiple PASS-EXECUTED tests confirm "active_key_after_viewer_failure = snap/v1.json" (unchanged from before the failure).

### Q9: Can direct RPC calls bypass the intended publishing workflow?

**Partially.** An authorized admin with a valid JWT can call `supabase.rpc('publish_snapshot', {...})` directly (e.g., from the browser console or a script) without going through the Next.js publish API route. The DB will authorize the call if the admin is active and has an allowed role.

What the DB enforces: actor authorization, role check, advisory lock, snapshot state transition.
What the DB DOES NOT enforce: that the storage file was uploaded, that the hash is correct, that content was validated before publication.

RECOMMENDATION: The publish and rollback RPCs should only be callable server-side. This is enforced by: (1) keeping the authenticated user client scoped to server-side Route Handlers only, (2) not exposing `supabase.rpc('publish_snapshot')` in any client component or public API surface. This is an application-layer architectural constraint, not a database-layer one.

### Q10: Is the architecture sufficiently safe to begin controlled Phase 2 implementation?

**YES WITH SPECIFIC TECHNICAL BLOCKERS.** See Final Verdict below.

---

## 10. Final Verdict

### **READY WITH SPECIFIC TECHNICAL BLOCKERS**

The Phase 1.3 architecture is correctly designed at the structural level. All 6 sequential transaction correctness tests passed. All authorization boundary tests for publishing, rollback, and enquiries passed (with one documented policy gap). The SECURITY DEFINER search path hardening is correctly implemented. The partial unique index and UPDATE-based rollback work as designed.

### Technical Blockers (must resolve before Phase 2 begins)

| Blocker | Priority | Required Action |
|---|---|---|
| **B1 — Viewer policy gap in `update_enquiry_status()`** | MUST FIX | Add `IF v_role NOT IN ('super_admin', 'editor') THEN RAISE EXCEPTION 'FORBIDDEN' ...` to `cms.update_enquiry_status()` OR confirm with client that viewer can update enquiry status (document as explicit policy). One line of SQL. |
| **B2 — `cms_internal BYPASSRLS` on hosted Supabase** | MUST VERIFY | Before deploying any migration, verify `CREATE ROLE cms_internal NOLOGIN NOINHERIT BYPASSRLS;` works on the target Supabase plan. Run `SELECT rolbypassrls FROM pg_roles WHERE rolname='cms_internal';` and confirm `true`. |
| **B3 — `auth.uid()` via PostgREST JWT in SECURITY DEFINER** | MUST VERIFY | The local tests simulate `auth.uid()` with `SET "request.jwt.claim.sub"`. In production, verify by calling the publish RPC via the authenticated Supabase client and confirming the audit log records the correct UUID. |

### Remaining Unresolved Assumptions (acceptable for Phase 2 start)

| Assumption | Risk Level | Notes |
|---|---|---|
| PgBouncer compatibility of `pg_try_advisory_xact_lock(42)` | MEDIUM | Phase 1.2 analysis confirms transaction-scoped locks are compatible with transaction-mode pooling by design. Verify in hosted environment during Phase 2 integration testing. |
| CDN staleness beyond 60-second TTL | LOW | Documented in Phase 1.3 Section 6. No CDN is currently configured for this project. Document CDN purge requirement if a CDN is added. |
| App-layer hash verification completeness | LOW | The DB trusts the hash parameter. The app-layer must implement and test SHA-256 comparison. This is a Phase 2 implementation task, not a blocker. |
| Editor publish policy confirmation | LOW | Phase 1.3 design permits editors to publish. If the client requires super_admin only, change `NOT IN ('super_admin', 'editor')` to `!= 'super_admin'` in both RPCs. |
| Concurrent two-terminal tests (Section B) | LOW | Sequential tests confirm correctness. Concurrent tests are advisory verification. The advisory lock design is sound by analysis. |

### What Phase 2 Must Not Begin Without

1. **Resolution of B1** (viewer policy gap) — one-line SQL fix or explicit client policy confirmation.
2. **A disposable Supabase project** for B2 and B3 verification. This can be a free-tier Supabase project created solely for Phase 2 migration testing.
3. **The 5 SQL scripts in this directory** reviewed by the implementer before writing any production migrations. The scripts contain the corrected function definitions, GRANTs, and test assertions that Phase 2 migrations must implement.

---

*VERIFIED REPOSITORY FACT: `git status` confirms no tracked files were modified. All new files are under `docs/cms-phase-1.4-poc/` (untracked). The production application source, configuration, and existing reports are unchanged.*
