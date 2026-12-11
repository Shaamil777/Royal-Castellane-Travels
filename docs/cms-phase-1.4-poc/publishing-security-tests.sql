-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: publishing-security-tests.sql
-- Purpose: Phase 1.4 POC — Publishing and rollback authorization boundary tests.
--          Tests direct RPC abuse, invalid authorization, and active-snapshot
--          integrity after each failure.
-- Prerequisite: Run privilege-audit.sql first to set up objects, OR run
--               this script in cms_poc_test which already has tables set up.
-- Run with: psql -U postgres -d cms_poc_test -f publishing-security-tests.sql
-- =============================================================================

\set ON_ERROR_STOP off
\echo ''
\echo '============================================================'
\echo 'Royal Castellane CMS — Publishing Security Tests'
\echo '============================================================'

-- =============================================================================
-- SETUP: Create a fresh disposable environment for publishing tests
-- =============================================================================

-- Schemas
CREATE SCHEMA IF NOT EXISTS cms;
CREATE SCHEMA IF NOT EXISTS auth_helpers;
CREATE SCHEMA IF NOT EXISTS auth;

-- auth.uid() simulation
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS UUID LANGUAGE sql STABLE AS $$
  SELECT COALESCE(current_setting('request.jwt.claim.sub', true)::UUID, NULL);
$$;

-- Enum types
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'snapshot_status') THEN
    CREATE TYPE public.snapshot_status AS ENUM
      ('in_progress','active','superseded','failed','rolled_back');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enquiry_status'
    AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'cms')) THEN
    CREATE TYPE cms.enquiry_status AS ENUM ('new','read','handled','archived');
  END IF;
END $$;

-- Tables
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('super_admin','editor','viewer')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_name TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.snapshot_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_key TEXT NOT NULL UNIQUE,
  snapshot_hash TEXT NOT NULL,
  snapshot_size_bytes BIGINT NOT NULL DEFAULT 0,
  schema_version INTEGER NOT NULL DEFAULT 1,
  status public.snapshot_status NOT NULL DEFAULT 'in_progress',
  published_by UUID,
  change_summary TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  activated_at TIMESTAMPTZ,
  deactivated_at TIMESTAMPTZ,
  cache_artifact_written BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_snapshot_versions_one_active
  ON public.snapshot_versions (status) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  message TEXT NOT NULL,
  status cms.enquiry_status NOT NULL DEFAULT 'new',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  action TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- auth_helpers.get_cms_role()
CREATE OR REPLACE FUNCTION auth_helpers.get_cms_role()
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, auth_helpers
AS $$
DECLARE v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM public.admin_profiles
  WHERE id = auth.uid() AND is_active = TRUE;
  RETURN v_role;
END; $$;

-- cms.publish_snapshot() — Phase 1.3 version
CREATE OR REPLACE FUNCTION cms.publish_snapshot(
  p_snapshot_key TEXT, p_snapshot_hash TEXT, p_snapshot_size_bytes BIGINT,
  p_schema_version INTEGER, p_change_summary TEXT, p_audit_diff JSONB
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, cms, auth_helpers
AS $$
DECLARE
  v_actor_id UUID; v_actor_role TEXT;
  v_new_id UUID; v_superseded_id UUID; v_lock_acquired BOOLEAN;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: must call with authenticated JWT' USING ERRCODE = 'P0005';
  END IF;
  v_actor_role := auth_helpers.get_cms_role();
  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN: no active admin profile' USING ERRCODE = 'P0006';
  END IF;
  IF v_actor_role NOT IN ('super_admin','editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % not authorized to publish', v_actor_role USING ERRCODE = 'P0007';
  END IF;
  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.snapshot_versions SET status='superseded', deactivated_at=now()
    WHERE status='active' RETURNING id INTO v_superseded_id;
  INSERT INTO public.snapshot_versions
    (snapshot_key,snapshot_hash,snapshot_size_bytes,schema_version,status,
     published_by,change_summary,published_at,activated_at,cache_artifact_written)
    VALUES (p_snapshot_key,p_snapshot_hash,p_snapshot_size_bytes,p_schema_version,
            'active',v_actor_id,p_change_summary,now(),now(),false)
    RETURNING id INTO v_new_id;
  INSERT INTO public.audit_log (actor_id,action,metadata,created_at)
    VALUES (v_actor_id,'content.publish',
            jsonb_build_object('new_snapshot_id',v_new_id,'actor_role',v_actor_role),now());
  RETURN jsonb_build_object('new_snapshot_id',v_new_id,'superseded_id',v_superseded_id);
END; $$;

-- cms.rollback_snapshot() — Phase 1.3 new function
CREATE OR REPLACE FUNCTION cms.rollback_snapshot(p_target_snapshot_id UUID, p_change_summary TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, cms, auth_helpers
AS $$
DECLARE
  v_actor_id UUID; v_actor_role TEXT; v_lock_acquired BOOLEAN;
  v_target_key TEXT; v_target_status TEXT;
  v_current_active_id UUID; v_current_active_key TEXT;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED' USING ERRCODE = 'P0005';
  END IF;
  v_actor_role := auth_helpers.get_cms_role();
  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN: no active admin profile' USING ERRCODE = 'P0006';
  END IF;
  IF v_actor_role NOT IN ('super_admin','editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % not authorized', v_actor_role USING ERRCODE = 'P0007';
  END IF;
  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT' USING ERRCODE = 'P0001';
  END IF;
  SELECT snapshot_key, status INTO v_target_key, v_target_status
    FROM public.snapshot_versions WHERE id = p_target_snapshot_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: snapshot % does not exist', p_target_snapshot_id USING ERRCODE = 'P0008';
  END IF;
  IF v_target_status NOT IN ('superseded','rolled_back') THEN
    RAISE EXCEPTION 'INVALID_TARGET: snapshot has status %, expected superseded or rolled_back',
      v_target_status USING ERRCODE = 'P0009';
  END IF;
  SELECT id, snapshot_key INTO v_current_active_id, v_current_active_key
    FROM public.snapshot_versions WHERE status = 'active';
  IF v_current_active_id IS NOT NULL THEN
    UPDATE public.snapshot_versions SET status='rolled_back', deactivated_at=now()
      WHERE id = v_current_active_id;
  END IF;
  UPDATE public.snapshot_versions
    SET status='active', activated_at=now(), deactivated_at=NULL
    WHERE id = p_target_snapshot_id;
  INSERT INTO public.audit_log (actor_id,action,metadata,created_at)
    VALUES (v_actor_id,'content.rollback',
            jsonb_build_object('restored',p_target_snapshot_id,'actor_role',v_actor_role),now());
  RETURN jsonb_build_object('restored_snapshot_id',p_target_snapshot_id,
                             'replaced_snapshot_id',v_current_active_id);
END; $$;

-- Grants
REVOKE ALL ON FUNCTION auth_helpers.get_cms_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION cms.publish_snapshot(TEXT,TEXT,BIGINT,INTEGER,TEXT,JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION cms.rollback_snapshot(UUID,TEXT) FROM PUBLIC;

-- Seed test profiles
DELETE FROM public.admin_profiles WHERE id IN (
  'a0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000002',
  'a0000000-0000-0000-0000-000000000003',
  'a0000000-0000-0000-0000-000000000004'
);
INSERT INTO public.admin_profiles (id,email,role,is_active,display_name) VALUES
  ('a0000000-0000-0000-0000-000000000001','superadmin@test.com','super_admin',true,'SuperAdmin'),
  ('a0000000-0000-0000-0000-000000000002','editor@test.com','editor',true,'Editor'),
  ('a0000000-0000-0000-0000-000000000003','viewer@test.com','viewer',true,'Viewer'),
  ('a0000000-0000-0000-0000-000000000004','inactive@test.com','super_admin',false,'Inactive');

DELETE FROM public.snapshot_versions;
DELETE FROM public.audit_log;

\echo 'Setup complete. Beginning publishing security tests.'

-- =============================================================================
-- TEST 1: Anonymous user (no JWT sub) attempts publish_snapshot()
-- EXPECTED: FAIL — UNAUTHORIZED (P0005): auth.uid() returns NULL
-- =============================================================================
\echo ''
\echo 'TEST 1: Anonymous publish — SHOULD FAIL: UNAUTHORIZED (P0005)'
RESET "request.jwt.claim.sub";
SELECT cms.publish_snapshot('key-anon','hash-anon',1024,1,'anon attempt','{}') AS test_1_result;
\echo 'TEST 1 active snapshot after failure:'
SELECT snapshot_key FROM public.snapshot_versions WHERE status='active';
-- Expected: 0 rows (no active snapshot exists yet, and none was created)

-- =============================================================================
-- TEST 2: Viewer role attempts publish_snapshot()
-- EXPECTED: FAIL — FORBIDDEN (P0007): viewer role not in allowed list
-- =============================================================================
\echo ''
\echo 'TEST 2: Viewer publish — SHOULD FAIL: FORBIDDEN (P0007)'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000003';
SELECT cms.publish_snapshot('key-viewer','hash-viewer',1024,1,'viewer attempt','{}') AS test_2_result;
\echo 'TEST 2 active snapshot unchanged:'
SELECT snapshot_key FROM public.snapshot_versions WHERE status='active';
-- Expected: 0 rows (no active snapshot changed)

-- =============================================================================
-- TEST 3: Editor calls publish_snapshot() with valid params
-- EXPECTED: SUCCEED — editor IS in the allowed list per Phase 1.3
-- Policy: editor CAN publish. If only super_admin should publish, the
-- IN ('super_admin','editor') clause must be changed to = 'super_admin'.
-- This test documents the current Phase 1.3 policy explicitly.
-- =============================================================================
\echo ''
\echo 'TEST 3: Editor publish — SHOULD SUCCEED (editor is in allowed role list per Phase 1.3)'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000002';
SELECT cms.publish_snapshot(
  'snapshots/editor-publish-001.json',
  'sha256-editor-hash-001',
  10240, 1, 'Editor first publish', '{}'::JSONB
) AS test_3_result;
SELECT snapshot_key, status FROM public.snapshot_versions WHERE status='active';
-- Expected: 1 row with editor-publish-001.json active

-- =============================================================================
-- TEST 4: super_admin calls publish_snapshot()
-- EXPECTED: SUCCEED — super_admin is in allowed list; previous snapshot becomes superseded
-- =============================================================================
\echo ''
\echo 'TEST 4: super_admin publish — SHOULD SUCCEED; editor snapshot superseded'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.publish_snapshot(
  'snapshots/superadmin-publish-001.json',
  'sha256-superadmin-hash-001',
  10241, 1, 'SuperAdmin publish', '{}'::JSONB
) AS test_4_result;
SELECT snapshot_key, status FROM public.snapshot_versions ORDER BY created_at;
-- Expected: editor-publish-001 is 'superseded', superadmin-publish-001 is 'active'

-- =============================================================================
-- TEST 5: Client attempts to activate an arbitrary snapshot_key not in the table
-- (Simulated: direct INSERT with status='active' — SHOULD FAIL: unique constraint OR no INSERT privilege)
-- EXPECTED: FAIL — unique index prevents second active row; direct INSERT blocked
-- =============================================================================
\echo ''
\echo 'TEST 5: Direct INSERT with arbitrary snapshot_key status=active — SHOULD FAIL'
-- Attempt a direct INSERT of an active row — simulates a client bypassing the RPC
-- Using postgres session directly (simulates a rogue client with direct DB access)
-- In production this would be blocked by RLS + no INSERT privilege for authenticated role
INSERT INTO public.snapshot_versions
  (snapshot_key, snapshot_hash, snapshot_size_bytes, schema_version, status, change_summary)
VALUES
  ('snapshots/rogue-inject.json', 'rogue-hash', 999, 1, 'active', 'rogue inject');
\echo 'TEST 5 expected: ERROR 23505 unique_violation or permission denied'
\echo 'TEST 5 active snapshot after failure attempt:'
SELECT snapshot_key FROM public.snapshot_versions WHERE status='active';
-- Expected: still superadmin-publish-001.json only

-- =============================================================================
-- TEST 6: Client attempts to supply a mismatched hash
-- (Simulate: app layer re-verify — in DB we test that published_by is immutable after publish)
-- In Phase 1.3, hash verification is an app-layer check (SHA-256 comparison).
-- DB test: verify that supplying a different hash for the same snapshot_key is rejected by UNIQUE.
-- EXPECTED: FAIL — snapshot_key unique constraint prevents reuse
-- =============================================================================
\echo ''
\echo 'TEST 6: Publish with same key different hash — SHOULD FAIL: UNIQUE(snapshot_key)'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.publish_snapshot(
  'snapshots/superadmin-publish-001.json',   -- already exists
  'sha256-DIFFERENT-hash',
  10241, 1, 'Hash mismatch test', '{}'::JSONB
) AS test_6_result;
\echo 'TEST 6 active snapshot unchanged:'
SELECT snapshot_key, snapshot_hash FROM public.snapshot_versions WHERE status='active';
-- Expected: original hash unchanged

-- =============================================================================
-- TEST 7: Deactivated admin calls publish_snapshot()
-- EXPECTED: FAIL — FORBIDDEN (P0006): get_cms_role() returns NULL for inactive=false
-- =============================================================================
\echo ''
\echo 'TEST 7: Inactive admin publish — SHOULD FAIL: FORBIDDEN (P0006)'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000004';
SELECT cms.publish_snapshot(
  'snapshots/inactive-admin-attempt.json',
  'sha256-inactive-hash',
  10242, 1, 'Inactive admin', '{}'::JSONB
) AS test_7_result;
\echo 'TEST 7 active snapshot unchanged:'
SELECT snapshot_key FROM public.snapshot_versions WHERE status='active';
-- Expected: superadmin-publish-001.json still active

-- =============================================================================
-- TEST 8: Call rollback_snapshot() with superseded snapshot_key that still exists
-- EXPECTED: SUCCEED without UNIQUE violation (UPDATE-based, not INSERT-based)
-- =============================================================================
\echo ''
\echo 'TEST 8: Rollback to existing superseded key — SHOULD SUCCEED (no UNIQUE violation)'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.rollback_snapshot(
  (SELECT id FROM public.snapshot_versions WHERE snapshot_key='snapshots/editor-publish-001.json'),
  'Rollback to editor publish'
) AS test_8_result;
SELECT snapshot_key, status FROM public.snapshot_versions ORDER BY created_at;
-- Expected: editor-publish-001 is 'active', superadmin-publish-001 is 'rolled_back'
-- Exactly 1 active row — no unique constraint violation

-- =============================================================================
-- TEST 9: Call rollback_snapshot() with snapshot_key missing from storage
-- (Simulated via app-layer pre-check — the DB function does not do storage HEAD checks)
-- We test the DB-layer: target must exist and be superseded/rolled_back.
-- Here we test the case where the target_snapshot_id does not exist in DB.
-- EXPECTED: FAIL — NOT_FOUND (P0008)
-- =============================================================================
\echo ''
\echo 'TEST 9: Rollback to non-existent snapshot_id — SHOULD FAIL: NOT_FOUND (P0008)'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.rollback_snapshot(
  'ffffffff-ffff-ffff-ffff-ffffffffffff'::UUID,
  'Missing snapshot rollback'
) AS test_9_result;
\echo 'TEST 9 active snapshot unchanged:'
SELECT snapshot_key FROM public.snapshot_versions WHERE status='active';
-- Expected: editor-publish-001.json still active

-- =============================================================================
-- TEST 10: Failed auth leaves active snapshot unchanged — verify with SELECT
-- (Meta-test: after all failures above, verify active snapshot integrity)
-- EXPECTED: Exactly 1 active row throughout all failure tests
-- =============================================================================
\echo ''
\echo 'TEST 10: Final active snapshot integrity check — SHOULD BE EXACTLY 1 ACTIVE ROW'
SELECT COUNT(*) AS active_snapshot_count FROM public.snapshot_versions WHERE status='active';
SELECT snapshot_key AS current_active_key FROM public.snapshot_versions WHERE status='active';
-- Expected: 1 / editor-publish-001.json (last successful rollback target)

\echo ''
\echo 'Audit log entries recorded during tests:'
SELECT action, (metadata->>'actor_role') AS actor_role, created_at
FROM public.audit_log ORDER BY created_at;

-- =============================================================================
-- CLEANUP
-- =============================================================================
\echo ''
\echo '--- Cleanup ---'
DROP FUNCTION IF EXISTS cms.publish_snapshot(TEXT,TEXT,BIGINT,INTEGER,TEXT,JSONB) CASCADE;
DROP FUNCTION IF EXISTS cms.rollback_snapshot(UUID,TEXT) CASCADE;
DROP FUNCTION IF EXISTS auth_helpers.get_cms_role() CASCADE;
DROP FUNCTION IF EXISTS auth.uid() CASCADE;
DROP TABLE IF EXISTS public.audit_log CASCADE;
DROP TABLE IF EXISTS public.snapshot_versions CASCADE;
DROP TABLE IF EXISTS public.enquiries CASCADE;
DROP TABLE IF EXISTS public.admin_profiles CASCADE;
DROP TYPE IF EXISTS cms.enquiry_status CASCADE;
DROP TYPE IF EXISTS public.snapshot_status CASCADE;
DROP SCHEMA IF EXISTS cms CASCADE;
DROP SCHEMA IF EXISTS auth_helpers CASCADE;
DROP SCHEMA IF EXISTS auth CASCADE;
\echo 'Cleanup complete.'
\echo ''
\echo '============================================================'
\echo 'Publishing Security Tests COMPLETE'
\echo '============================================================'
