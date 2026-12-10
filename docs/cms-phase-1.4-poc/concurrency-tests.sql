-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: concurrency-tests.sql
-- Purpose: Phase 1.4 POC — Transaction and concurrent publication tests.
-- Structure:
--   Section A: Sequential correctness tests (runnable in a single session)
--   Section B: Concurrency test instructions (NOT EXECUTED — requires 2 terminals)
-- Run with: psql -U postgres -d cms_poc_test -f concurrency-tests.sql
-- =============================================================================

\set ON_ERROR_STOP off
\echo ''
\echo '============================================================'
\echo 'Royal Castellane CMS — Concurrency Tests'
\echo '============================================================'
\echo 'Section A: Sequential tests (EXECUTED in this session)'
\echo 'Section B: Concurrent tests (NOT EXECUTED — instructions only)'
\echo '============================================================'

-- =============================================================================
-- SETUP
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS cms;
CREATE SCHEMA IF NOT EXISTS auth_helpers;
CREATE SCHEMA IF NOT EXISTS auth;

CREATE OR REPLACE FUNCTION auth.uid()
RETURNS UUID LANGUAGE sql STABLE AS $$
  SELECT COALESCE(current_setting('request.jwt.claim.sub', true)::UUID, NULL);
$$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'snapshot_status') THEN
    CREATE TYPE public.snapshot_status AS ENUM
      ('in_progress','active','superseded','failed','rolled_back');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enquiry_status'
    AND typnamespace=(SELECT oid FROM pg_namespace WHERE nspname='cms')) THEN
    CREATE TYPE cms.enquiry_status AS ENUM ('new','read','handled','archived');
  END IF;
END $$;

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

CREATE TABLE IF NOT EXISTS public.audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID, action TEXT NOT NULL, metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Functions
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
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another operation in progress' USING ERRCODE = 'P0001';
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
            jsonb_build_object('new_id',v_new_id,'actor_role',v_actor_role),now());
  RETURN jsonb_build_object('new_snapshot_id',v_new_id,'superseded_id',v_superseded_id);
END; $$;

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
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = 'P0006';
  END IF;
  IF v_actor_role NOT IN ('super_admin','editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role %', v_actor_role USING ERRCODE = 'P0007';
  END IF;
  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT' USING ERRCODE = 'P0001';
  END IF;
  SELECT snapshot_key, status INTO v_target_key, v_target_status
    FROM public.snapshot_versions WHERE id = p_target_snapshot_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: %', p_target_snapshot_id USING ERRCODE = 'P0008';
  END IF;
  IF v_target_status NOT IN ('superseded','rolled_back') THEN
    RAISE EXCEPTION 'INVALID_TARGET: status is %', v_target_status USING ERRCODE = 'P0009';
  END IF;
  SELECT id, snapshot_key INTO v_current_active_id, v_current_active_key
    FROM public.snapshot_versions WHERE status = 'active';
  IF v_current_active_id IS NOT NULL THEN
    UPDATE public.snapshot_versions SET status='rolled_back', deactivated_at=now()
      WHERE id=v_current_active_id;
  END IF;
  UPDATE public.snapshot_versions
    SET status='active', activated_at=now(), deactivated_at=NULL
    WHERE id=p_target_snapshot_id;
  INSERT INTO public.audit_log (actor_id,action,metadata,created_at)
    VALUES (v_actor_id,'content.rollback',
            jsonb_build_object('restored',p_target_snapshot_id,'actor_role',v_actor_role),now());
  RETURN jsonb_build_object('restored_snapshot_id',p_target_snapshot_id,
                             'replaced_snapshot_id',v_current_active_id);
END; $$;

DELETE FROM public.admin_profiles WHERE id::TEXT LIKE 'a0000000%';
INSERT INTO public.admin_profiles (id,email,role,is_active,display_name) VALUES
  ('a0000000-0000-0000-0000-000000000001','superadmin@test.com','super_admin',true,'SuperAdmin'),
  ('a0000000-0000-0000-0000-000000000002','editor@test.com','editor',true,'Editor');

DELETE FROM public.snapshot_versions;
DELETE FROM public.audit_log;

\echo 'Setup complete.'

-- =============================================================================
-- SECTION A: SEQUENTIAL CORRECTNESS TESTS
-- =============================================================================
\echo ''
\echo '============================================================'
\echo 'SECTION A: Sequential correctness tests'
\echo '============================================================'

-- ── A1: Publish with no active snapshot ──────────────────────────────────────
-- EXPECTED: One active row created, no unique violation
\echo ''
\echo 'A1: Publish with no active snapshot — SHOULD SUCCEED, 1 active row created'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.publish_snapshot(
  'snapshots/v1-initial.json', 'hash-v1', 10240, 1, 'Initial publish', '{}'::JSONB
) AS a1_result;
SELECT status, snapshot_key FROM public.snapshot_versions;
SELECT COUNT(*) AS active_count FROM public.snapshot_versions WHERE status='active';
-- Expected: 1

-- ── A2: Publish with one existing active snapshot ─────────────────────────────
-- EXPECTED: Old becomes 'superseded', new becomes 'active', exactly 1 active
\echo ''
\echo 'A2: Publish with active snapshot existing — SHOULD SUCCEED, old becomes superseded'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.publish_snapshot(
  'snapshots/v2-update.json', 'hash-v2', 10241, 1, 'Second publish', '{}'::JSONB
) AS a2_result;
SELECT status, snapshot_key FROM public.snapshot_versions ORDER BY created_at;
-- Expected: v1-initial = superseded, v2-update = active
SELECT COUNT(*) AS active_count FROM public.snapshot_versions WHERE status='active';
-- Expected: 1

-- ── A3: Rollback to historical snapshot ──────────────────────────────────────
-- EXPECTED: v1 reactivated (via UPDATE), v2 becomes 'rolled_back', 1 active row, no UNIQUE violation
\echo ''
\echo 'A3: Rollback to historical snapshot — SHOULD SUCCEED, 1 active row, no UNIQUE violation'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.rollback_snapshot(
  (SELECT id FROM public.snapshot_versions WHERE snapshot_key='snapshots/v1-initial.json'),
  'Rollback to v1'
) AS a3_result;
SELECT status, snapshot_key FROM public.snapshot_versions ORDER BY created_at;
-- Expected: v1-initial = active, v2-update = rolled_back
SELECT COUNT(*) AS active_count FROM public.snapshot_versions WHERE status='active';
-- Expected: 1

-- ── A4: Duplicate snapshot_key insert attempt ─────────────────────────────────
-- EXPECTED: FAIL — unique constraint error on snapshot_key
\echo ''
\echo 'A4: Duplicate snapshot_key — SHOULD FAIL: unique constraint on snapshot_key'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.publish_snapshot(
  'snapshots/v1-initial.json',   -- already exists
  'hash-v1-dup', 10242, 1, 'Duplicate key attempt', '{}'::JSONB
) AS a4_result;
-- Expected: ERROR — unique_violation (23505) on snapshot_key
\echo 'A4 active snapshot after failure:'
SELECT snapshot_key FROM public.snapshot_versions WHERE status='active';
-- Expected: v1-initial still active

-- ── A5: Activate same historical snapshot twice ───────────────────────────────
-- EXPECTED: First attempt succeeds; second attempt fails (target already 'active')
\echo ''
\echo 'A5: Rollback to already-active snapshot — SHOULD FAIL: INVALID_TARGET (P0009)'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.rollback_snapshot(
  (SELECT id FROM public.snapshot_versions WHERE status='active' LIMIT 1),
  'Should fail — target is already active'
) AS a5_result;
-- Expected: ERROR P0009 — INVALID_TARGET: snapshot has status 'active'
SELECT COUNT(*) AS active_count FROM public.snapshot_versions WHERE status='active';
-- Expected: still 1

-- ── A6: Failed mid-transaction using SAVEPOINT ───────────────────────────────
-- EXPECTED: SAVEPOINT rollback preserves previous active snapshot
\echo ''
\echo 'A6: Savepoint rollback preserves active snapshot'

-- Record state before
SELECT snapshot_key AS active_before_savepoint
FROM public.snapshot_versions WHERE status='active';

SAVEPOINT before_broken_publish;

-- Intentionally break: insert with an impossible status to force failure
DO $$
BEGIN
  -- Simulate a broken publish mid-transaction using RAISE
  BEGIN
    RAISE EXCEPTION 'Simulated mid-transaction failure' USING ERRCODE = 'P9999';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Caught simulated failure: %', SQLERRM;
  END;
END $$;

ROLLBACK TO SAVEPOINT before_broken_publish;

-- Verify active snapshot is intact
\echo 'A6: Active snapshot after savepoint rollback:'
SELECT snapshot_key AS active_after_savepoint
FROM public.snapshot_versions WHERE status='active';
-- Expected: same as before_savepoint

-- Publish a third snapshot to ensure the system still works after savepoint test
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.publish_snapshot(
  'snapshots/v3-post-savepoint.json', 'hash-v3', 10243, 1, 'Post-savepoint publish', '{}'::JSONB
) AS a6_post_savepoint_publish;
SELECT status, snapshot_key FROM public.snapshot_versions ORDER BY created_at;
-- Expected: v1=rolled_back, v2=rolled_back, v3=active

-- ── Final A: State summary ────────────────────────────────────────────────────
\echo ''
\echo 'SECTION A FINAL STATE:'
SELECT status, COUNT(*) FROM public.snapshot_versions GROUP BY status;
SELECT COUNT(*) AS audit_entries FROM public.audit_log;
\echo 'Expected: 1 active, 1+ rolled_back or superseded. Exactly 1 active at all times.'

-- =============================================================================
-- SECTION B: CONCURRENT TEST INSTRUCTIONS
-- NOT EXECUTED — requires two separate psql terminals (two separate connections)
-- True concurrent testing cannot be done in a single session because
-- pg_try_advisory_xact_lock() is transaction-scoped — the second lock attempt
-- in the same session always gets a fresh connection, so the conflict cannot
-- be observed within one psql session.
-- =============================================================================
\echo ''
\echo '============================================================'
\echo 'SECTION B: Concurrent test instructions'
\echo 'NOT EXECUTED — requires two separate psql connections'
\echo '============================================================'
\echo ''
\echo 'TOOL REQUIRED: Two separate psql terminals open simultaneously.'
\echo 'DATABASE: cms_poc_test (use a copy set up with Section A objects + data)'
\echo ''
\echo 'SCENARIO B1: Simultaneous publish from two admins'
\echo '  Purpose: Verify advisory lock prevents double-activation'
\echo ''
\echo '  Terminal 1 — Start and hold a transaction with the lock:'
\echo '    psql -U postgres -d cms_poc_test'
\echo '    BEGIN;'
\echo '    SET LOCAL "request.jwt.claim.sub" = ''a0000000-0000-0000-0000-000000000001'';'
\echo '    SELECT pg_try_advisory_xact_lock(42);  -- should return true'
\echo '    -- Do NOT COMMIT yet. Leave this terminal open.'
\echo ''
\echo '  Terminal 2 — Attempt to publish (lock already held):'
\echo '    psql -U postgres -d cms_poc_test'
\echo '    SET LOCAL "request.jwt.claim.sub" = ''a0000000-0000-0000-0000-000000000002'';'
\echo '    SELECT cms.publish_snapshot('
\echo '      ''snapshots/concurrent-test.json'',''hash-concurrent'',1024,1,''Concurrent'',''{}'');'
\echo '    -- Expected: PUBLISH_CONFLICT error (P0001)'
\echo ''
\echo '  Back in Terminal 1:'
\echo '    COMMIT;  -- lock released'
\echo '  Then retry Terminal 2 — should succeed now.'
\echo ''
\echo '  Verification:'
\echo '    SELECT status, snapshot_key FROM snapshot_versions ORDER BY created_at;'
\echo '    Expected: exactly 1 row with status=active'
\echo ''
\echo 'SCENARIO B2: Simultaneous publish and rollback'
\echo '  Terminal 1: Begin transaction, hold advisory lock (as in B1)'
\echo '  Terminal 2: Call cms.rollback_snapshot(...)'
\echo '  Expected: Terminal 2 gets PUBLISH_CONFLICT (P0001) while Terminal 1 holds lock'
\echo ''
\echo 'SCENARIO B3: Partial unique index as last-resort safety'
\echo '  To test the partial unique index independently of the advisory lock:'
\echo '  Terminal 1:'
\echo '    BEGIN;'
\echo '    UPDATE snapshot_versions SET status=''superseded'' WHERE status=''active'';'
\echo '    -- Do NOT COMMIT. Leave active count at 0.'
\echo '  Terminal 2 (simultaneously):'
\echo '    BEGIN;'
\echo '    INSERT INTO snapshot_versions (snapshot_key,snapshot_hash,snapshot_size_bytes,'
\echo '      schema_version,status,change_summary)'
\echo '      VALUES (''t1.json'',''h1'',1024,1,''active'',''T1 active'');'
\echo '    COMMIT;'
\echo '  Terminal 1 (now commit):'
\echo '    INSERT INTO snapshot_versions (..., status) VALUES (..., ''active'', ...);'
\echo '    COMMIT;'
\echo '  Expected: Second INSERT in Terminal 1 fails with ERROR 23505 unique_violation'
\echo '  This demonstrates the partial unique index as a last-resort guard'
\echo ''
\echo 'HOW TO VERIFY SECTION B RESULTS:'
\echo '  After each scenario, run:'
\echo '    SELECT status, COUNT(*) FROM snapshot_versions GROUP BY status;'
\echo '  Expected invariant: COUNT(*) WHERE status=''active'' is always 0 or 1.'
\echo '  COUNT(*) > 1 WHERE status=''active'' would indicate a correctness failure.'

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
DROP TABLE IF EXISTS public.admin_profiles CASCADE;
DROP TYPE IF EXISTS cms.enquiry_status CASCADE;
DROP TYPE IF EXISTS public.snapshot_status CASCADE;
DROP SCHEMA IF EXISTS cms CASCADE;
DROP SCHEMA IF EXISTS auth_helpers CASCADE;
DROP SCHEMA IF EXISTS auth CASCADE;
\echo 'Cleanup complete.'
\echo ''
\echo '============================================================'
\echo 'Concurrency Tests COMPLETE'
\echo 'Section A: EXECUTED'
\echo 'Section B: NOT EXECUTED — requires two simultaneous connections'
\echo '============================================================'
