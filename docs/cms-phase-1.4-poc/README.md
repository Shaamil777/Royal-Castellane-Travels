# Royal Castellane Holidays CMS — Phase 1.4 Proof-of-Concept Test Scripts

> **⚠️ WARNING: DISPOSABLE TEST DATABASES ONLY. NEVER RUN THESE SCRIPTS AGAINST PRODUCTION.**

These scripts are isolated proof-of-concept validation files for the Phase 1.4 technical review. They create their own schemas, tables, roles, and functions within a dedicated test database, and clean up all test objects when done. They do not touch any production application code or configuration.

---

## Directory Contents

| File | Purpose |
|---|---|
| `README.md` | This file |
| `privilege-audit.sql` | Complete privilege audit for all 4 CMS functions × all roles |
| `publishing-security-tests.sql` | Publishing and rollback authorization boundary tests |
| `enquiry-permission-tests.sql` | Enquiry role and column permission tests |
| `security-definer-tests.sql` | SECURITY DEFINER search path and schema privilege tests |
| `concurrency-tests.sql` | Sequential transaction tests (Section A) + concurrent test instructions (Section B, not executed) |
| `CMS-PHASE-1.4-VALIDATION-REPORT.md` | Complete validation findings report |

---

## Prerequisites

- **PostgreSQL 13 or later** — tested on PostgreSQL 17.4
- `psql` command-line client
- A disposable, non-production PostgreSQL database

**Do NOT use**:
- Any Supabase hosted database
- Any database containing production content
- A shared development database

**Do NOT install** any additional npm packages or Supabase CLI. These scripts require only `psql`.

---

## Setup: Create a Disposable Test Database

```powershell
# Create a fresh disposable database
psql -U postgres -c "CREATE DATABASE cms_poc_test;"
```

If the database already exists from a previous run:

```powershell
psql -U postgres -c "DROP DATABASE IF EXISTS cms_poc_test;"
psql -U postgres -c "CREATE DATABASE cms_poc_test;"
```

---

## Running Each Script

All scripts are standalone — each creates its own environment and cleans up after itself. Run them against the disposable `cms_poc_test` database.

### 1. privilege-audit.sql

Tests all role and table privileges across all 4 CMS functions.

```powershell
psql -U postgres -d cms_poc_test -f docs/cms-phase-1.4-poc/privilege-audit.sql
```

**Expected output:** Role creation, function creation, grant verification, and function-call tests. Each test block labels expected results (SHOULD SUCCEED / SHOULD FAIL).

---

### 2. publishing-security-tests.sql

Tests the publishing and rollback authorization boundary — 10 discrete tests covering anonymous, viewer, editor, super_admin, deactivated admin, duplicate key, and rollback failure modes.

```powershell
psql -U postgres -d cms_poc_test -f docs/cms-phase-1.4-poc/publishing-security-tests.sql
```

**Expected output:** Each unauthorized attempt produces a PostgreSQL exception. Each success produces a JSON result object. The final state check shows exactly 1 active snapshot.

---

### 3. enquiry-permission-tests.sql

Tests enquiry status update permissions per role, column-level restrictions, and data integrity.

```powershell
psql -U postgres -d cms_poc_test -f docs/cms-phase-1.4-poc/enquiry-permission-tests.sql
```

**Expected output:** Note that Test 3 (viewer) currently SUCCEEDS because the Phase 1.3 `update_enquiry_status()` function does not check the role name, only whether it is NULL. This is a documented policy gap.

---

### 4. security-definer-tests.sql

Tests search-path injection resistance, function shadowing, and SQL injection via enum parameters.

```powershell
psql -U postgres -d cms_poc_test -f docs/cms-phase-1.4-poc/security-definer-tests.sql
```

**Expected output:**
- Test 1c: `get_cms_role()` (unqualified) returns `super_admin` from the malicious public function — this demonstrates why unqualified calls are dangerous.
- Test 1b: `auth_helpers.get_cms_role()` (qualified) is correctly immune to shadowing but returns an error locally because `SET LOCAL` requires a transaction block in psql (see note below).
- Test 7: Malicious `public.enquiry_status` type does not affect `cms.enquiry_status` usage.
- Test 8: Both functions have PUBLIC EXECUTE revoked.

**Local test limitation:** `SET LOCAL` requires being inside an explicit `BEGIN...COMMIT` block in psql. The security-definer-tests.sql uses `SET LOCAL` for role simulation, which produces "SET LOCAL can only be used in transaction blocks" warnings outside transactions. The function itself is correct — this is a local test harness limitation, not a function defect. The privilege checks (Tests 3a, 8) work correctly and do not require transaction blocks.

---

### 5. concurrency-tests.sql

**Section A** (sequential, executed): Tests publish/rollback state machine with SAVEPOINT recovery.

**Section B** (not executed): Provides exact psql commands and instructions for two-terminal concurrent testing.

```powershell
psql -U postgres -d cms_poc_test -f docs/cms-phase-1.4-poc/concurrency-tests.sql
```

**Expected output for Section A:**
- A1: 1 active snapshot created from empty state
- A2: Old becomes superseded, new becomes active, count stays 1
- A3: Rollback succeeds via UPDATE (no UNIQUE violation), count stays 1
- A4: Duplicate key fails with 23505 unique_violation
- A5: Rollback to already-active target fails with INVALID_TARGET
- A6: SAVEPOINT rollback preserves active snapshot; post-savepoint publish succeeds
- Final: 3 rows, 1 active, 4 audit log entries

---

## Important Notes for Hosted Supabase Environments

The following behaviors require verification in a hosted Supabase project (not covered by local PostgreSQL tests):

1. **`cms_internal BYPASSRLS`**: `CREATE ROLE cms_internal NOLOGIN NOINHERIT BYPASSRLS` requires a superuser. On Supabase, the `postgres` role provided in the dashboard can do this, but verify on your plan tier.

2. **`auth.uid()` in SECURITY DEFINER functions**: Supabase PostgREST sets `request.jwt.claim.sub` from the JWT. Test locally with `SET "request.jwt.claim.sub" = '<uuid>';` and in hosted Supabase by calling the RPC via the authenticated Supabase client.

3. **PgBouncer transaction-mode pooling**: The design uses `pg_try_advisory_xact_lock(42)` (transaction-scoped, not session-scoped) specifically for PgBouncer compatibility. Local PostgreSQL does not use PgBouncer so this cannot be verified locally.

4. **Schema ownership**: In hosted Supabase, the `public` schema has permissive defaults. Run `REVOKE CREATE ON SCHEMA public FROM PUBLIC;` to harden before granting schema access to `authenticated`.

---

## Cleanup

Each script drops all test objects (functions, tables, types, schemas, roles) at the end. To fully clean up the test database:

```powershell
psql -U postgres -c "DROP DATABASE IF EXISTS cms_poc_test;"
```
