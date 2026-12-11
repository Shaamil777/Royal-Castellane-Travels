-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: privilege-audit.sql
-- Purpose: Phase 1.4 POC — Complete PostgreSQL privilege audit for all
--          four CMS functions × all roles × all required table permissions.
-- Database: cms_poc_test (disposable, created before running this script)
-- Run with: psql -U postgres -d cms_poc_test -f privilege-audit.sql
-- =============================================================================

\set ON_ERROR_STOP off
\echo ''
\echo '============================================================'
\echo 'Royal Castellane CMS — Phase 1.4 Privilege Audit'
\echo '============================================================'
\echo ''

-- =============================================================================
-- SECTION 0: CREATE DISPOSABLE TEST DATABASE OBJECTS
-- Note: Run this script inside the cms_poc_test disposable database.
--       The final cleanup section drops all test objects.
-- =============================================================================

BEGIN;

-- ── 0.1 Schemas ──────────────────────────────────────────────────────────────

CREATE SCHEMA IF NOT EXISTS cms;
CREATE SCHEMA IF NOT EXISTS auth_helpers;

-- ── 0.2 Minimal auth schema simulation ───────────────────────────────────────
-- In hosted Supabase, auth.uid() is set by PostgREST JWT extraction.
-- Locally we simulate it via a session variable.

CREATE SCHEMA IF NOT EXISTS auth;

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    current_setting('request.jwt.claim.sub', true)::UUID,
    NULL
  );
$$;

-- ── 0.3 Enum types ────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'snapshot_status') THEN
    CREATE TYPE public.snapshot_status AS ENUM (
      'in_progress', 'active', 'superseded', 'failed', 'rolled_back'
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enquiry_status'
                 AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'cms')) THEN
    CREATE TYPE cms.enquiry_status AS ENUM ('new', 'read', 'handled', 'archived');
  END IF;
END $$;

-- ── 0.4 Tables ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT NOT NULL UNIQUE,
  role        TEXT NOT NULL CHECK (role IN ('super_admin', 'editor', 'viewer')),
  is_active   BOOLEAN NOT NULL DEFAULT true,
  display_name TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.snapshot_versions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_key           TEXT NOT NULL UNIQUE,
  snapshot_hash          TEXT NOT NULL,
  snapshot_size_bytes    BIGINT NOT NULL DEFAULT 0,
  schema_version         INTEGER NOT NULL DEFAULT 1,
  status                 public.snapshot_status NOT NULL DEFAULT 'in_progress',
  published_by           UUID,  -- Relaxed FK for local test (no auth.users table)
  change_summary         TEXT NOT NULL DEFAULT '',
  published_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  activated_at           TIMESTAMPTZ,
  deactivated_at         TIMESTAMPTZ,
  cache_artifact_written BOOLEAN NOT NULL DEFAULT false,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Safety net: at most one active snapshot at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_snapshot_versions_one_active
  ON public.snapshot_versions (status)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.enquiries (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  message      TEXT NOT NULL,
  status       cms.enquiry_status NOT NULL DEFAULT 'new',
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_log (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id   UUID,
  action     TEXT NOT NULL,
  metadata   JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;

-- =============================================================================
-- SECTION 1: CREATE TEST ROLES
-- =============================================================================
\echo ''
\echo '--- SECTION 1: Create test roles ---'

-- Expected result: roles created without error
-- Using test_ prefix to avoid collisions with any existing roles

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'test_cms_internal') THEN
    CREATE ROLE test_cms_internal NOLOGIN NOINHERIT;
    -- NOTE: BYPASSRLS requires superuser. On hosted Supabase this requires verification.
    -- Locally we use SUPERUSER on the postgres user (which already has it) but we
    -- deliberately do NOT grant BYPASSRLS to test_cms_internal here to simulate the
    -- hosted environment constraint. See HOSTED SUPABASE note below.
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'test_authenticated') THEN
    CREATE ROLE test_authenticated NOLOGIN NOINHERIT;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'test_anon') THEN
    CREATE ROLE test_anon NOLOGIN NOINHERIT;
  END IF;
END $$;

-- HOSTED SUPABASE: REQUIRES VERIFICATION IN HOSTED ENVIRONMENT
-- In hosted Supabase, 'authenticated' and 'anon' are pre-created built-in roles.
-- The cms_internal BYPASSRLS grant requires a superuser and may not be available
-- on all Supabase plan tiers. Test here uses postgres (superuser) to simulate
-- the cms_internal BYPASSRLS behavior.

\echo 'Test roles created: test_cms_internal, test_authenticated, test_anon'

-- =============================================================================
-- SECTION 2: CREATE auth_helpers.get_cms_role() FUNCTION
-- =============================================================================
\echo ''
\echo '--- SECTION 2: Create auth_helpers.get_cms_role() ---'

-- Owner: test_cms_internal (simulated by postgres in local test)
-- SECURITY DEFINER with fixed search_path excluding public

CREATE OR REPLACE FUNCTION auth_helpers.get_cms_role()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, auth_helpers
AS $$
DECLARE
  v_role TEXT;
BEGIN
  SELECT role INTO v_role
  FROM public.admin_profiles
  WHERE id = auth.uid()
    AND is_active = TRUE;
  RETURN v_role;  -- NULL if not found or inactive
END;
$$;

-- In production: ALTER FUNCTION auth_helpers.get_cms_role() OWNER TO cms_internal;
-- Locally using postgres as owner (superuser has equivalent access).

REVOKE ALL ON FUNCTION auth_helpers.get_cms_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_helpers.get_cms_role() TO test_authenticated;

\echo 'auth_helpers.get_cms_role() created'

-- =============================================================================
-- SECTION 3: CREATE cms.publish_snapshot() FUNCTION (Phase 1.3 version)
-- =============================================================================
\echo ''
\echo '--- SECTION 3: Create cms.publish_snapshot() ---'

CREATE OR REPLACE FUNCTION cms.publish_snapshot(
  p_snapshot_key        TEXT,
  p_snapshot_hash       TEXT,
  p_snapshot_size_bytes BIGINT,
  p_schema_version      INTEGER,
  p_change_summary      TEXT,
  p_audit_diff          JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
-- public EXCLUDED: search_path injection risk
-- auth_helpers INCLUDED: needed for auth_helpers.get_cms_role()
-- cms INCLUDED: needed for cms.enquiry_status enum type
SET search_path = pg_catalog, cms, auth_helpers
AS $$
DECLARE
  v_actor_id        UUID;
  v_actor_role      TEXT;
  v_new_id          UUID;
  v_superseded_id   UUID;
  v_lock_acquired   BOOLEAN;
BEGIN
  -- Step 0: Identify and verify the calling actor via auth.uid()
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: publish_snapshot must be called with an authenticated user JWT'
      USING ERRCODE = 'P0005';
  END IF;

  v_actor_role := auth_helpers.get_cms_role();
  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN: calling user has no active admin profile'
      USING ERRCODE = 'P0006';
  END IF;

  IF v_actor_role NOT IN ('super_admin', 'editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % is not authorized to publish. Required: super_admin or editor',
      v_actor_role USING ERRCODE = 'P0007';
  END IF;

  -- Step 1: Acquire transaction-level advisory lock (compatible with PgBouncer transaction mode)
  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish or rollback is in progress'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 2: Deactivate the current active snapshot (UPDATE before INSERT)
  UPDATE public.snapshot_versions
    SET status        = 'superseded',
        deactivated_at = now()
    WHERE status = 'active'
    RETURNING id INTO v_superseded_id;

  -- Step 3: Insert new active snapshot
  INSERT INTO public.snapshot_versions (
    snapshot_key, snapshot_hash, snapshot_size_bytes, schema_version,
    status, published_by, change_summary, published_at, activated_at,
    cache_artifact_written
  ) VALUES (
    p_snapshot_key, p_snapshot_hash, p_snapshot_size_bytes, p_schema_version,
    'active', v_actor_id, p_change_summary, now(), now(), false
  )
  RETURNING id INTO v_new_id;

  -- Step 4: Write audit log
  INSERT INTO public.audit_log (actor_id, action, metadata, created_at)
  VALUES (
    v_actor_id,
    'content.publish',
    jsonb_build_object(
      'new_snapshot_id',  v_new_id,
      'superseded_id',    v_superseded_id,
      'snapshot_key',     p_snapshot_key,
      'actor_role',       v_actor_role
    ),
    now()
  );

  RETURN jsonb_build_object('new_snapshot_id', v_new_id, 'superseded_id', v_superseded_id);
END;
$$;

REVOKE ALL ON FUNCTION cms.publish_snapshot(TEXT, TEXT, BIGINT, INTEGER, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cms.publish_snapshot(TEXT, TEXT, BIGINT, INTEGER, TEXT, JSONB) TO test_authenticated;

\echo 'cms.publish_snapshot() created'

-- =============================================================================
-- SECTION 4: CREATE cms.rollback_snapshot() FUNCTION (Phase 1.3 new function)
-- =============================================================================
\echo ''
\echo '--- SECTION 4: Create cms.rollback_snapshot() ---'

CREATE OR REPLACE FUNCTION cms.rollback_snapshot(
  p_target_snapshot_id UUID,
  p_change_summary     TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, cms, auth_helpers
AS $$
DECLARE
  v_actor_id              UUID;
  v_actor_role            TEXT;
  v_lock_acquired         BOOLEAN;
  v_target_key            TEXT;
  v_target_status         TEXT;
  v_current_active_id     UUID;
  v_current_active_key    TEXT;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: rollback_snapshot must be called with authenticated JWT'
      USING ERRCODE = 'P0005';
  END IF;

  v_actor_role := auth_helpers.get_cms_role();
  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN: calling user has no active admin profile'
      USING ERRCODE = 'P0006';
  END IF;
  IF v_actor_role NOT IN ('super_admin', 'editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % is not authorized to rollback', v_actor_role
      USING ERRCODE = 'P0007';
  END IF;

  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish or rollback is in progress'
      USING ERRCODE = 'P0001';
  END IF;

  -- Validate target row
  SELECT snapshot_key, status
    INTO v_target_key, v_target_status
    FROM public.snapshot_versions
    WHERE id = p_target_snapshot_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: snapshot_versions row % does not exist', p_target_snapshot_id
      USING ERRCODE = 'P0008';
  END IF;

  IF v_target_status NOT IN ('superseded', 'rolled_back') THEN
    RAISE EXCEPTION 'INVALID_TARGET: snapshot has status %, not superseded or rolled_back', v_target_status
      USING ERRCODE = 'P0009';
  END IF;

  -- Record current active
  SELECT id, snapshot_key
    INTO v_current_active_id, v_current_active_key
    FROM public.snapshot_versions
    WHERE status = 'active';

  -- Deactivate current active
  IF v_current_active_id IS NOT NULL THEN
    UPDATE public.snapshot_versions
      SET status = 'rolled_back', deactivated_at = now()
      WHERE id = v_current_active_id;
  END IF;

  -- Reactivate target using UPDATE (not INSERT — avoids UNIQUE(snapshot_key) violation)
  UPDATE public.snapshot_versions
    SET status = 'active', activated_at = now(), deactivated_at = NULL
    WHERE id = p_target_snapshot_id;

  INSERT INTO public.audit_log (actor_id, action, metadata, created_at)
  VALUES (
    v_actor_id, 'content.rollback',
    jsonb_build_object(
      'restored_snapshot_id',  p_target_snapshot_id,
      'restored_snapshot_key', v_target_key,
      'replaced_snapshot_id',  v_current_active_id,
      'actor_role',            v_actor_role
    ),
    now()
  );

  RETURN jsonb_build_object('restored_snapshot_id', p_target_snapshot_id,
                             'replaced_snapshot_id', v_current_active_id);
END;
$$;

REVOKE ALL ON FUNCTION cms.rollback_snapshot(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cms.rollback_snapshot(UUID, TEXT) TO test_authenticated;

\echo 'cms.rollback_snapshot() created'

-- =============================================================================
-- SECTION 5: CREATE cms.update_enquiry_status() FUNCTION (Phase 1.3 version)
-- =============================================================================
\echo ''
\echo '--- SECTION 5: Create cms.update_enquiry_status() ---'

CREATE OR REPLACE FUNCTION cms.update_enquiry_status(
  p_enquiry_id UUID,
  p_new_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, cms, auth_helpers
AS $$
DECLARE
  v_role       TEXT;
  v_old_status TEXT;
  v_new_enum   cms.enquiry_status;
BEGIN
  v_role := auth_helpers.get_cms_role();
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: caller is not an active admin'
      USING ERRCODE = 'P0002';
  END IF;

  BEGIN
    v_new_enum := p_new_status::cms.enquiry_status;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'INVALID_STATUS: % is not a valid enquiry status', p_new_status
      USING ERRCODE = 'P0003';
  END;

  SELECT status::TEXT INTO v_old_status
  FROM public.enquiries
  WHERE id = p_enquiry_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: enquiry % does not exist', p_enquiry_id
      USING ERRCODE = 'P0004';
  END IF;

  UPDATE public.enquiries
    SET status = v_new_enum, updated_at = now()
    WHERE id = p_enquiry_id;

  INSERT INTO public.audit_log (actor_id, action, metadata, created_at)
  VALUES (
    auth.uid(), 'enquiry.status_change',
    jsonb_build_object('enquiry_id', p_enquiry_id,
                       'old_status', v_old_status,
                       'new_status', p_new_status,
                       'changed_by_role', v_role),
    now()
  );

  RETURN jsonb_build_object('enquiry_id', p_enquiry_id,
                             'old_status', v_old_status,
                             'new_status', p_new_status);
END;
$$;

REVOKE ALL ON FUNCTION cms.update_enquiry_status(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cms.update_enquiry_status(UUID, TEXT) TO test_authenticated;

\echo 'cms.update_enquiry_status() created'

-- =============================================================================
-- SECTION 6: GRANT TABLE PRIVILEGES (Phase 1.3 corrected set)
-- =============================================================================
\echo ''
\echo '--- SECTION 6: Apply table grants ---'

-- cms_internal (simulated by postgres function owner) needs:
-- Note: In this local test the functions run as postgres (superuser) so these
-- grants are not strictly required locally. They are listed here for documentation
-- and for use in the hosted Supabase migration where cms_internal is a real role.

-- Functions run as postgres superuser in this local test
-- In production:
--   ALTER TABLE public.admin_profiles OWNER TO cms_internal;
--   ALTER FUNCTION auth_helpers.get_cms_role() OWNER TO cms_internal;
--   ALTER FUNCTION cms.publish_snapshot(...) OWNER TO cms_internal;
--   ALTER FUNCTION cms.rollback_snapshot(...) OWNER TO cms_internal;
--   ALTER FUNCTION cms.update_enquiry_status(...) OWNER TO cms_internal;
--   GRANT SELECT ON public.enquiries TO cms_internal;
--   GRANT UPDATE (status, updated_at) ON public.enquiries TO cms_internal;
--   GRANT INSERT ON public.audit_log TO cms_internal;
--   GRANT SELECT ON public.snapshot_versions TO cms_internal;
--   GRANT INSERT ON public.snapshot_versions TO cms_internal;
--   GRANT UPDATE ON public.snapshot_versions TO cms_internal;

-- Grant authenticated role SELECT on snapshot_versions (read history UI)
GRANT SELECT ON public.snapshot_versions TO test_authenticated;

-- Grant authenticated role SELECT on enquiries (admin view)
GRANT SELECT ON public.enquiries TO test_authenticated;

-- Grant authenticated role SELECT on admin_profiles (own row via RLS simulation)
GRANT SELECT ON public.admin_profiles TO test_authenticated;

-- Explicitly deny direct UPDATE on enquiries to authenticated
REVOKE UPDATE ON public.enquiries FROM test_authenticated;
REVOKE DELETE ON public.enquiries FROM test_authenticated;
REVOKE INSERT ON public.audit_log FROM test_authenticated;

-- Deny all to anon
REVOKE ALL ON public.snapshot_versions FROM test_anon;
REVOKE ALL ON public.enquiries FROM test_anon;
REVOKE ALL ON public.admin_profiles FROM test_anon;
REVOKE ALL ON public.audit_log FROM test_anon;

\echo 'Grants applied'

-- =============================================================================
-- SECTION 7: SEED TEST DATA
-- =============================================================================
\echo ''
\echo '--- SECTION 7: Seed test data ---'

-- Test admin UUIDs
-- super_admin: a0000000-0000-0000-0000-000000000001
-- editor:      a0000000-0000-0000-0000-000000000002
-- viewer:      a0000000-0000-0000-0000-000000000003
-- inactive:    a0000000-0000-0000-0000-000000000004

INSERT INTO public.admin_profiles (id, email, role, is_active, display_name) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'superadmin@test.com', 'super_admin', true,  'Test SuperAdmin'),
  ('a0000000-0000-0000-0000-000000000002', 'editor@test.com',     'editor',      true,  'Test Editor'),
  ('a0000000-0000-0000-0000-000000000003', 'viewer@test.com',     'viewer',      true,  'Test Viewer'),
  ('a0000000-0000-0000-0000-000000000004', 'inactive@test.com',   'super_admin', false, 'Inactive Admin');

INSERT INTO public.enquiries (id, customer_name, customer_phone, customer_email, message) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'Test Customer', '+91 99999 00001', 'customer@test.com', 'Test enquiry message');

\echo 'Test data seeded'

-- =============================================================================
-- SECTION 8: PRIVILEGE TESTS — auth_helpers.get_cms_role()
-- =============================================================================
\echo ''
\echo '=== TEST BLOCK: auth_helpers.get_cms_role() ==='

-- TEST 8.1: super_admin gets correct role
-- EXPECTED: 'super_admin'
\echo 'TEST 8.1: get_cms_role() as super_admin — SHOULD RETURN super_admin'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT auth_helpers.get_cms_role() AS result_8_1;

-- TEST 8.2: editor gets correct role
-- EXPECTED: 'editor'
\echo 'TEST 8.2: get_cms_role() as editor — SHOULD RETURN editor'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000002';
SELECT auth_helpers.get_cms_role() AS result_8_2;

-- TEST 8.3: viewer gets correct role
-- EXPECTED: 'viewer'
\echo 'TEST 8.3: get_cms_role() as viewer — SHOULD RETURN viewer'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000003';
SELECT auth_helpers.get_cms_role() AS result_8_3;

-- TEST 8.4: inactive admin gets NULL
-- EXPECTED: NULL
\echo 'TEST 8.4: get_cms_role() as inactive admin — SHOULD RETURN NULL'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000004';
SELECT auth_helpers.get_cms_role() AS result_8_4;

-- TEST 8.5: unknown user gets NULL
-- EXPECTED: NULL
\echo 'TEST 8.5: get_cms_role() as unknown user — SHOULD RETURN NULL'
SET LOCAL "request.jwt.claim.sub" = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
SELECT auth_helpers.get_cms_role() AS result_8_5;

-- =============================================================================
-- SECTION 9: PRIVILEGE TESTS — cms.publish_snapshot()
-- =============================================================================
\echo ''
\echo '=== TEST BLOCK: cms.publish_snapshot() ==='

-- TEST 9.1: super_admin publishes — SHOULD SUCCEED
\echo 'TEST 9.1: super_admin publishes — SHOULD SUCCEED'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.publish_snapshot(
  'snapshots/snapshot-test-001.json',
  'abc123hash001',
  10240,
  1,
  'First publish test',
  '{}'::JSONB
) AS result_9_1;

-- Verify exactly one active row
SELECT COUNT(*) AS active_count_after_first_publish FROM public.snapshot_versions WHERE status = 'active';

-- TEST 9.2: editor publishes — SHOULD SUCCEED
\echo 'TEST 9.2: editor publishes — SHOULD SUCCEED'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000002';
SELECT cms.publish_snapshot(
  'snapshots/snapshot-test-002.json',
  'abc123hash002',
  10241,
  1,
  'Second publish by editor',
  '{}'::JSONB
) AS result_9_2;

-- Verify still exactly one active row (previous became superseded)
SELECT COUNT(*) AS active_count_after_editor_publish FROM public.snapshot_versions WHERE status = 'active';
SELECT COUNT(*) AS superseded_count FROM public.snapshot_versions WHERE status = 'superseded';

-- TEST 9.3: viewer attempts publish — SHOULD FAIL WITH FORBIDDEN (P0007)
\echo 'TEST 9.3: viewer publishes — SHOULD FAIL WITH FORBIDDEN'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000003';
SELECT cms.publish_snapshot(
  'snapshots/snapshot-test-003.json',
  'abc123hash003',
  10242,
  1,
  'Unauthorized viewer publish',
  '{}'::JSONB
) AS result_9_3;

-- Verify active snapshot unchanged after viewer failure
SELECT snapshot_key AS active_key_after_viewer_failure FROM public.snapshot_versions WHERE status = 'active';

-- TEST 9.4: inactive admin attempts publish — SHOULD FAIL WITH FORBIDDEN (P0006)
\echo 'TEST 9.4: inactive admin publishes — SHOULD FAIL WITH FORBIDDEN'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000004';
SELECT cms.publish_snapshot(
  'snapshots/snapshot-test-004.json',
  'abc123hash004',
  10243,
  1,
  'Inactive admin publish attempt',
  '{}'::JSONB
) AS result_9_4;

-- TEST 9.5: anonymous (no auth.uid()) attempts publish — SHOULD FAIL WITH UNAUTHORIZED (P0005)
\echo 'TEST 9.5: anon publishes (no JWT sub) — SHOULD FAIL WITH UNAUTHORIZED'
RESET "request.jwt.claim.sub";
SELECT cms.publish_snapshot(
  'snapshots/snapshot-test-005.json',
  'abc123hash005',
  10244,
  1,
  'Anon publish attempt',
  '{}'::JSONB
) AS result_9_5;

-- TEST 9.6: Duplicate snapshot_key — SHOULD FAIL WITH UNIQUE VIOLATION
\echo 'TEST 9.6: duplicate snapshot_key — SHOULD FAIL WITH UNIQUE VIOLATION'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.publish_snapshot(
  'snapshots/snapshot-test-002.json',   -- already exists
  'different-hash',
  10245,
  1,
  'Duplicate key test',
  '{}'::JSONB
) AS result_9_6;

-- =============================================================================
-- SECTION 10: PRIVILEGE TESTS — cms.rollback_snapshot()
-- =============================================================================
\echo ''
\echo '=== TEST BLOCK: cms.rollback_snapshot() ==='

-- Get the ID of the superseded snapshot for rollback test
DO $$
DECLARE v_superseded_id UUID;
BEGIN
  SELECT id INTO v_superseded_id
  FROM public.snapshot_versions
  WHERE status = 'superseded'
  ORDER BY deactivated_at DESC
  LIMIT 1;
  RAISE NOTICE 'Superseded snapshot ID for rollback: %', v_superseded_id;
END $$;

-- TEST 10.1: super_admin rolls back to superseded — SHOULD SUCCEED (no UNIQUE violation)
\echo 'TEST 10.1: super_admin rollback — SHOULD SUCCEED'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.rollback_snapshot(
  (SELECT id FROM public.snapshot_versions WHERE status = 'superseded' ORDER BY deactivated_at DESC LIMIT 1),
  'Rollback to previous snapshot'
) AS result_10_1;

-- Verify exactly one active row (no UNIQUE violation)
SELECT COUNT(*) AS active_count_after_rollback FROM public.snapshot_versions WHERE status = 'active';

-- TEST 10.2: rollback to non-existent snapshot — SHOULD FAIL (NOT_FOUND P0008)
\echo 'TEST 10.2: rollback to non-existent ID — SHOULD FAIL NOT_FOUND'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.rollback_snapshot(
  'ffffffff-ffff-ffff-ffff-ffffffffffff'::UUID,
  'Rollback to ghost'
) AS result_10_2;

-- TEST 10.3: rollback to currently active snapshot — SHOULD FAIL (INVALID_TARGET P0009)
\echo 'TEST 10.3: rollback to currently active snapshot — SHOULD FAIL INVALID_TARGET'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.rollback_snapshot(
  (SELECT id FROM public.snapshot_versions WHERE status = 'active' LIMIT 1),
  'Should fail'
) AS result_10_3;

-- TEST 10.4: viewer attempts rollback — SHOULD FAIL FORBIDDEN
\echo 'TEST 10.4: viewer rollback — SHOULD FAIL FORBIDDEN'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000003';
SELECT cms.rollback_snapshot(
  (SELECT id FROM public.snapshot_versions WHERE status = 'rolled_back' LIMIT 1),
  'Viewer rollback attempt'
) AS result_10_4;

-- =============================================================================
-- SECTION 11: PRIVILEGE TESTS — cms.update_enquiry_status()
-- =============================================================================
\echo ''
\echo '=== TEST BLOCK: cms.update_enquiry_status() ==='

-- TEST 11.1: super_admin updates status — SHOULD SUCCEED
\echo 'TEST 11.1: super_admin updates enquiry status — SHOULD SUCCEED'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001',
  'read'
) AS result_11_1;

-- TEST 11.2: editor updates status — SHOULD SUCCEED
\echo 'TEST 11.2: editor updates enquiry status — SHOULD SUCCEED'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000002';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001',
  'handled'
) AS result_11_2;

-- TEST 11.3: viewer updates status — SHOULD FAIL (get_cms_role returns 'viewer', but function only checks IS NOT NULL)
-- NOTE: The current Phase 1.3 cms.update_enquiry_status() checks v_role IS NULL,
-- which means ANY active admin including viewer can call it. This is a DESIGN REVIEW ITEM.
-- Expected behavior per Phase 1.3: SUCCEEDS for viewer (function only blocks NULL/inactive).
-- Policy decision required: should viewer be blocked from update_enquiry_status()?
\echo 'TEST 11.3: viewer updates enquiry status — DESIGN REVIEW: returns role (viewer) but IS NOT NULL check passes'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000003';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001',
  'archived'
) AS result_11_3;

-- TEST 11.4: inactive admin updates — SHOULD FAIL (get_cms_role returns NULL for inactive)
\echo 'TEST 11.4: inactive admin updates enquiry status — SHOULD FAIL UNAUTHORIZED'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000004';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001',
  'new'
) AS result_11_4;

-- TEST 11.5: invalid status value — SHOULD FAIL INVALID_STATUS
\echo 'TEST 11.5: invalid status value — SHOULD FAIL INVALID_STATUS'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001',
  'deleted'
) AS result_11_5;

-- TEST 11.6: direct UPDATE on enquiries by authenticated — SHOULD FAIL (REVOKED)
\echo 'TEST 11.6: direct UPDATE on enquiries by test_authenticated — SHOULD FAIL PERMISSION ERROR'
-- Note: We simulate this by checking privileges, not by SET ROLE (which requires GRANT)
SELECT has_table_privilege('test_authenticated', 'public.enquiries', 'UPDATE') AS auth_has_direct_update_privilege;
-- Expected: false

-- TEST 11.7: direct DELETE on enquiries by authenticated — SHOULD FAIL (REVOKED)
SELECT has_table_privilege('test_authenticated', 'public.enquiries', 'DELETE') AS auth_has_direct_delete_privilege;
-- Expected: false

-- TEST 11.8: direct INSERT on audit_log by authenticated — SHOULD FAIL (REVOKED)
SELECT has_table_privilege('test_authenticated', 'public.audit_log', 'INSERT') AS auth_has_audit_insert_privilege;
-- Expected: false

-- =============================================================================
-- SECTION 12: UNAUTHORIZED DIRECT TABLE ACCESS TESTS
-- =============================================================================
\echo ''
\echo '=== TEST BLOCK: Direct table access denial ==='

-- TEST 12.1: anon has no privilege on any table
SELECT has_table_privilege('test_anon', 'public.snapshot_versions', 'SELECT') AS anon_snapshot_select;
SELECT has_table_privilege('test_anon', 'public.enquiries', 'SELECT') AS anon_enquiry_select;
SELECT has_table_privilege('test_anon', 'public.audit_log', 'SELECT') AS anon_audit_select;
SELECT has_table_privilege('test_anon', 'public.admin_profiles', 'SELECT') AS anon_admin_select;
-- All expected: false

-- TEST 12.2: Verify function EXECUTE grants
SELECT has_function_privilege('test_authenticated', 'auth_helpers.get_cms_role()', 'EXECUTE') AS auth_can_exec_get_role;
SELECT has_function_privilege('test_anon', 'auth_helpers.get_cms_role()', 'EXECUTE') AS anon_can_exec_get_role;
-- Expected: true, false

SELECT has_function_privilege('test_authenticated',
  'cms.publish_snapshot(text,text,bigint,integer,text,jsonb)', 'EXECUTE') AS auth_can_exec_publish;
SELECT has_function_privilege('test_anon',
  'cms.publish_snapshot(text,text,bigint,integer,text,jsonb)', 'EXECUTE') AS anon_can_exec_publish;
-- Expected: true, false

-- =============================================================================
-- SECTION 13: HOSTED SUPABASE SPECIFIC NOTES
-- =============================================================================
\echo ''
\echo '--- SECTION 13: Hosted Supabase notes (not executed locally) ---'
\echo ''
\echo 'HOSTED SUPABASE: REQUIRES VERIFICATION IN HOSTED ENVIRONMENT'
\echo 'The following must be verified in hosted Supabase before Phase 2:'
\echo '1. ALTER ROLE cms_internal BYPASSRLS — requires superuser; check plan tier.'
\echo '2. CREATE ROLE cms_internal NOLOGIN NOINHERIT BYPASSRLS — may need Supabase support.'
\echo '3. auth.uid() behavior via PostgREST JWT extraction in SECURITY DEFINER context.'
\echo '4. pg_try_advisory_xact_lock(42) behavior with PgBouncer transaction-mode pooling.'
\echo '5. GRANT CREATE ON SCHEMA auth_helpers TO cms_internal — may conflict with Supabase owned schemas.'

-- =============================================================================
-- SECTION 14: FINAL STATE VERIFICATION
-- =============================================================================
\echo ''
\echo '--- SECTION 14: Final state verification ---'

SELECT status, COUNT(*) as count FROM public.snapshot_versions GROUP BY status;
SELECT COUNT(*) AS audit_log_entries FROM public.audit_log;
SELECT COUNT(*) AS active_snapshots FROM public.snapshot_versions WHERE status = 'active';
-- Expected: exactly 1 active snapshot

-- =============================================================================
-- SECTION 15: CLEANUP — DROP ALL TEST OBJECTS
-- =============================================================================
\echo ''
\echo '--- SECTION 15: Cleanup ---'

-- Drop functions
DROP FUNCTION IF EXISTS cms.publish_snapshot(TEXT, TEXT, BIGINT, INTEGER, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS cms.rollback_snapshot(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS cms.update_enquiry_status(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS auth_helpers.get_cms_role() CASCADE;
DROP FUNCTION IF EXISTS auth.uid() CASCADE;

-- Drop tables
DROP TABLE IF EXISTS public.audit_log CASCADE;
DROP TABLE IF EXISTS public.enquiries CASCADE;
DROP TABLE IF EXISTS public.snapshot_versions CASCADE;
DROP TABLE IF EXISTS public.admin_profiles CASCADE;

-- Drop types
DROP TYPE IF EXISTS cms.enquiry_status CASCADE;
DROP TYPE IF EXISTS public.snapshot_status CASCADE;

-- Drop schemas
DROP SCHEMA IF EXISTS cms CASCADE;
DROP SCHEMA IF EXISTS auth_helpers CASCADE;
DROP SCHEMA IF EXISTS auth CASCADE;

-- Drop roles
DROP ROLE IF EXISTS test_cms_internal;
DROP ROLE IF EXISTS test_authenticated;
DROP ROLE IF EXISTS test_anon;

\echo 'Cleanup complete.'
\echo ''
\echo '============================================================'
\echo 'Royal Castellane CMS — Privilege Audit COMPLETE'
\echo '============================================================'
