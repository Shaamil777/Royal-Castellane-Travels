-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: publishing-authorization-tests.sql
-- Purpose: Phase 1.5 — Publishing and rollback authorization boundary tests.
--          Verifies that:
--          (a) authenticated users CANNOT call publish/rollback directly,
--          (b) service_role calls with valid/invalid actor UUIDs behave correctly,
--          (c) the active snapshot is never corrupted by failed operations.
--
-- Prerequisite: Run corrected-publishing-functions.sql first (which seeds tables
--               and creates roles). The postgres superuser is used to simulate
--               service_role calls by SET ROLE test_service_role.
-- Run with: psql -U postgres -d cms_poc_15_test -f publishing-authorization-tests.sql
-- =============================================================================

\set ON_ERROR_STOP off
\echo ''
\echo '============================================================'
\echo 'Phase 1.5 — Publishing Authorization Tests'
\echo '============================================================'

-- =============================================================================
-- SETUP: Seed test profiles and clean snapshot state
-- =============================================================================
-- Use fixed UUIDs for reproducibility
DELETE FROM public.admin_profiles WHERE id IN (
  'b0000000-0000-0000-0000-000000000001',
  'b0000000-0000-0000-0000-000000000002',
  'b0000000-0000-0000-0000-000000000003',
  'b0000000-0000-0000-0000-000000000004'
);
INSERT INTO public.admin_profiles (id, email, role, is_active, display_name) VALUES
  ('b0000000-0000-0000-0000-000000000001','superadmin@rch.test','super_admin',true,'Super Admin'),
  ('b0000000-0000-0000-0000-000000000002','editor@rch.test',    'editor',     true,'Editor'),
  ('b0000000-0000-0000-0000-000000000003','viewer@rch.test',    'viewer',     true,'Viewer'),
  ('b0000000-0000-0000-0000-000000000004','inactive@rch.test',  'super_admin',false,'Inactive Admin');

DELETE FROM public.snapshot_versions;
DELETE FROM public.audit_log;

\echo 'Seed complete. Beginning Phase 1.5 publishing authorization tests.'

-- =============================================================================
-- TEST PA1: Authenticated role CANNOT call publish_snapshot() directly
-- SIMULATES: Browser user calling supabase.rpc('publish_snapshot', ...)
-- EXPECTED: ERROR: permission denied for function publish_snapshot
-- =============================================================================
\echo ''
\echo 'TEST PA1: authenticated directly calls publish_snapshot() — SHOULD FAIL: permission denied'
BEGIN;
SET LOCAL ROLE test_authenticated;
SELECT cms.publish_snapshot(
  'b0000000-0000-0000-0000-000000000001'::UUID,
  'snapshots/pa1-rogue.json', 'sha256-rogue', 1024, 1, 'direct rogue call', '{}'::JSONB
) AS pa1_result;
ROLLBACK;
\echo 'PA1 expected: ERROR: permission denied for function cms.publish_snapshot'
SELECT snapshot_key FROM public.snapshot_versions WHERE status='active';
\echo 'PA1 active snapshot: EXPECTED 0 rows (unchanged)'

-- =============================================================================
-- TEST PA2: Authenticated role CANNOT call rollback_snapshot() directly
-- EXPECTED: ERROR: permission denied for function rollback_snapshot
-- =============================================================================
\echo ''
\echo 'TEST PA2: authenticated directly calls rollback_snapshot() — SHOULD FAIL: permission denied'
BEGIN;
SET LOCAL ROLE test_authenticated;
SELECT cms.rollback_snapshot(
  'b0000000-0000-0000-0000-000000000001'::UUID,
  gen_random_uuid(),
  'direct rollback attempt'
) AS pa2_result;
ROLLBACK;
\echo 'PA2 expected: ERROR: permission denied for function cms.rollback_snapshot'

-- =============================================================================
-- TEST PA3: Anon role CANNOT call publish_snapshot()
-- EXPECTED: ERROR: permission denied
-- =============================================================================
\echo ''
\echo 'TEST PA3: anon role directly calls publish_snapshot() — SHOULD FAIL: permission denied'
BEGIN;
SET LOCAL ROLE test_anon;
SELECT cms.publish_snapshot(
  'b0000000-0000-0000-0000-000000000001'::UUID,
  'snapshots/pa3-anon.json', 'sha256-anon', 1024, 1, 'anon attempt', '{}'::JSONB
) AS pa3_result;
ROLLBACK;
\echo 'PA3 expected: ERROR: permission denied'

-- =============================================================================
-- TEST PA4: service_role + super_admin actor → SUCCEEDS
-- SIMULATES: Trusted Next.js Route Handler calling RPC after session verification
-- EXPECTED: SUCCEED; 1 active snapshot row; audit log entry
-- =============================================================================
\echo ''
\echo 'TEST PA4: service_role publish with valid super_admin actor — SHOULD SUCCEED'
BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.publish_snapshot(
  'b0000000-0000-0000-0000-000000000001'::UUID,  -- super_admin, active
  'snapshots/v1-superadmin.json',
  'sha256-v1-superadmin-aabbccdd',
  20480, 1, 'First publish via super_admin', '{}'::JSONB
) AS pa4_result;
COMMIT;
\echo 'PA4 state after publish:'
SELECT snapshot_key, status, published_by FROM public.snapshot_versions ORDER BY created_at;
SELECT actor_id, action, metadata FROM public.audit_log ORDER BY created_at;
\echo 'PA4 expected: 1 active row (v1-superadmin.json), audit log entry with actor_id=b0000000-...0001'

-- =============================================================================
-- TEST PA5: service_role + editor actor → SUCCEEDS; previous snapshot superseded
-- EXPECTED: SUCCEED; v1 becomes superseded; v2 becomes active
-- =============================================================================
\echo ''
\echo 'TEST PA5: service_role publish with valid editor actor — SHOULD SUCCEED'
BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.publish_snapshot(
  'b0000000-0000-0000-0000-000000000002'::UUID,  -- editor, active
  'snapshots/v2-editor.json',
  'sha256-v2-editor-aabbccdd',
  20481, 1, 'Second publish via editor', '{}'::JSONB
) AS pa5_result;
COMMIT;
\echo 'PA5 state after publish:'
SELECT snapshot_key, status FROM public.snapshot_versions ORDER BY created_at;
\echo 'PA5 expected: v1=superseded, v2=active'

-- =============================================================================
-- TEST PA6: service_role + viewer actor UUID → FAILS: FORBIDDEN (viewer role)
-- EXPECTED: FAIL; active snapshot unchanged; no audit log entry for this attempt
-- =============================================================================
\echo ''
\echo 'TEST PA6: service_role + viewer actor_id — SHOULD FAIL: FORBIDDEN (P0007)'
BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.publish_snapshot(
  'b0000000-0000-0000-0000-000000000003'::UUID,  -- viewer, active
  'snapshots/pa6-viewer.json',
  'sha256-pa6-viewer',
  1024, 1, 'Viewer publish attempt', '{}'::JSONB
) AS pa6_result;
ROLLBACK;
\echo 'PA6 expected: ERROR: FORBIDDEN: role viewer is not authorized to publish'
SELECT snapshot_key, status FROM public.snapshot_versions WHERE status='active';
\echo 'PA6 active snapshot: EXPECTED v2-editor.json (unchanged)'

-- =============================================================================
-- TEST PA7: service_role + inactive admin UUID → FAILS: FORBIDDEN (is_active=false)
-- EXPECTED: FAIL; active snapshot unchanged
-- =============================================================================
\echo ''
\echo 'TEST PA7: service_role + inactive actor_id — SHOULD FAIL: FORBIDDEN (P0006)'
BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.publish_snapshot(
  'b0000000-0000-0000-0000-000000000004'::UUID,  -- super_admin but inactive
  'snapshots/pa7-inactive.json',
  'sha256-pa7-inactive',
  1024, 1, 'Inactive admin publish attempt', '{}'::JSONB
) AS pa7_result;
ROLLBACK;
\echo 'PA7 expected: ERROR: FORBIDDEN: actor ... is deactivated'
SELECT snapshot_key, status FROM public.snapshot_versions WHERE status='active';
\echo 'PA7 active snapshot: EXPECTED v2-editor.json (unchanged)'

-- =============================================================================
-- TEST PA8: service_role + nonexistent actor UUID → FAILS: FORBIDDEN
-- EXPECTED: FAIL (actor not found in admin_profiles)
-- =============================================================================
\echo ''
\echo 'TEST PA8: service_role + nonexistent actor UUID — SHOULD FAIL: FORBIDDEN (P0006)'
BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.publish_snapshot(
  'ffffffff-ffff-ffff-ffff-ffffffffffff'::UUID,  -- does not exist
  'snapshots/pa8-ghost.json',
  'sha256-pa8-ghost',
  1024, 1, 'Ghost actor publish', '{}'::JSONB
) AS pa8_result;
ROLLBACK;
\echo 'PA8 expected: ERROR: FORBIDDEN: actor ... not found in admin_profiles'
SELECT snapshot_key, status FROM public.snapshot_versions WHERE status='active';
\echo 'PA8 active snapshot: EXPECTED v2-editor.json (unchanged)'

-- =============================================================================
-- TEST PA9: service_role + NULL actor UUID → FAILS: UNAUTHORIZED
-- EXPECTED: FAIL (P0005: actor_id is required)
-- =============================================================================
\echo ''
\echo 'TEST PA9: service_role + NULL actor_id — SHOULD FAIL: UNAUTHORIZED (P0005)'
BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.publish_snapshot(
  NULL::UUID,
  'snapshots/pa9-null.json',
  'sha256-pa9-null',
  1024, 1, 'Null actor attempt', '{}'::JSONB
) AS pa9_result;
ROLLBACK;
\echo 'PA9 expected: ERROR: UNAUTHORIZED: actor_id is required'

-- =============================================================================
-- TEST PA10: service_role rollback to existing superseded snapshot — SUCCEEDS
-- EXPECTED: v1-superadmin becomes active; v2-editor becomes rolled_back; no UNIQUE violation
-- =============================================================================
\echo ''
\echo 'TEST PA10: service_role rollback to superseded v1 — SHOULD SUCCEED (no UNIQUE violation)'
-- Get v1 UUID
\echo 'Current state before rollback:'
SELECT id, snapshot_key, status FROM public.snapshot_versions ORDER BY created_at;

SELECT cms.rollback_snapshot(
  'b0000000-0000-0000-0000-000000000001'::UUID,  -- super_admin actor
  (SELECT id FROM public.snapshot_versions WHERE snapshot_key='snapshots/v1-superadmin.json'),
  'Rolling back to v1'
) AS pa10_result;

\echo 'PA10 state after rollback:'
SELECT snapshot_key, status FROM public.snapshot_versions ORDER BY created_at;
\echo 'PA10 expected: v1=active, v2=rolled_back; exactly 1 active row'
SELECT COUNT(*) AS active_count FROM public.snapshot_versions WHERE status='active';
\echo 'PA10 expected: active_count = 1'

-- =============================================================================
-- TEST PA11: Rollback to nonexistent snapshot ID — FAILS: NOT_FOUND
-- EXPECTED: FAIL (P0008); current active snapshot unchanged
-- =============================================================================
\echo ''
\echo 'TEST PA11: rollback to nonexistent snapshot ID — SHOULD FAIL: NOT_FOUND (P0008)'
BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.rollback_snapshot(
  'b0000000-0000-0000-0000-000000000001'::UUID,
  'ffffffff-ffff-ffff-ffff-000000000001'::UUID,  -- does not exist
  'Ghost rollback'
) AS pa11_result;
ROLLBACK;
\echo 'PA11 expected: ERROR: NOT_FOUND: snapshot ... does not exist'
SELECT snapshot_key, status FROM public.snapshot_versions WHERE status='active';
\echo 'PA11 active snapshot: EXPECTED v1-superadmin.json (unchanged)'

-- =============================================================================
-- TEST PA12: Direct INSERT to snapshot_versions as authenticated → FAILS
-- (Simulates browser user trying to bypass RPC by inserting active row directly)
-- EXPECTED: permission denied (no INSERT privilege for test_authenticated)
-- =============================================================================
\echo ''
\echo 'TEST PA12: authenticated direct INSERT active snapshot row — SHOULD FAIL: permission denied'
BEGIN;
SET LOCAL ROLE test_authenticated;
INSERT INTO public.snapshot_versions
  (snapshot_key, snapshot_hash, snapshot_size_bytes, schema_version, status, change_summary)
VALUES
  ('snapshots/pa12-rogue-inject.json', 'rogue-hash', 999, 1, 'active', 'rogue inject');
ROLLBACK;
\echo 'PA12 expected: ERROR: permission denied for table snapshot_versions'
SELECT COUNT(*) AS active_count FROM public.snapshot_versions WHERE status='active';
\echo 'PA12 expected: still 1 active row (v1-superadmin.json)'

-- =============================================================================
-- TEST PA13: Audit log records verified actor UUID for all successful publishes
-- EXPECTED: actor_id in audit_log matches the seeded admin UUIDs (not fabricated)
-- =============================================================================
\echo ''
\echo 'TEST PA13: Audit log actor_id integrity check'
SELECT
  al.action,
  al.actor_id,
  ap.email AS actor_email,
  ap.role AS actor_role,
  al.metadata->>'actor_role' AS metadata_role
FROM public.audit_log al
LEFT JOIN public.admin_profiles ap ON ap.id = al.actor_id
ORDER BY al.created_at;
\echo 'PA13 expected: all actor_ids resolve to known admin_profiles; metadata_role matches actual role'

-- =============================================================================
-- SUMMARY
-- =============================================================================
\echo ''
\echo '============================================================'
\echo 'Publishing Authorization Test Summary'
\echo '============================================================'
\echo 'PA1: authenticated direct publish      → EXPECTED: permission denied'
\echo 'PA2: authenticated direct rollback     → EXPECTED: permission denied'
\echo 'PA3: anon direct publish               → EXPECTED: permission denied'
\echo 'PA4: service_role + super_admin        → EXPECTED: succeed, 1 active row'
\echo 'PA5: service_role + editor             → EXPECTED: succeed, old superseded'
\echo 'PA6: service_role + viewer actor       → EXPECTED: FORBIDDEN P0007'
\echo 'PA7: service_role + inactive actor     → EXPECTED: FORBIDDEN P0006'
\echo 'PA8: service_role + nonexistent actor  → EXPECTED: FORBIDDEN P0006'
\echo 'PA9: service_role + NULL actor         → EXPECTED: UNAUTHORIZED P0005'
\echo 'PA10: rollback to superseded           → EXPECTED: succeed, no UNIQUE violation'
\echo 'PA11: rollback to nonexistent          → EXPECTED: NOT_FOUND P0008'
\echo 'PA12: direct snapshot INSERT           → EXPECTED: permission denied'
\echo 'PA13: audit log actor integrity        → EXPECTED: all actor_ids resolve to admin_profiles'
