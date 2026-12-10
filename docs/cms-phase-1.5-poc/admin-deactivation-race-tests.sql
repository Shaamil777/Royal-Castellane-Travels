-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: admin-deactivation-race-tests.sql
-- Purpose: Phase 1.5 — Tests for the deactivation race condition.
--          Verifies that SELECT ... FOR SHARE on admin_profiles prevents a
--          concurrent deactivation from completing while a publish is running.
--
-- SECTION A: Sequential tests (can be run in one session)
-- SECTION B: Concurrent test instructions (NOT EXECUTED — requires 2 terminals)
--
-- Prerequisite: Run corrected-publishing-functions.sql first.
-- Run with: psql -U postgres -d cms_poc_15_test -f admin-deactivation-race-tests.sql
-- =============================================================================

\set ON_ERROR_STOP off
\echo ''
\echo '============================================================'
\echo 'Phase 1.5 — Admin Deactivation Race Tests'
\echo '============================================================'

-- SETUP
DELETE FROM public.admin_profiles WHERE id IN (
  'd0000000-0000-0000-0000-000000000001',
  'd0000000-0000-0000-0000-000000000002'
);
INSERT INTO public.admin_profiles (id, email, role, is_active, display_name) VALUES
  ('d0000000-0000-0000-0000-000000000001','dr.active-editor@rch.test','editor',true,'Active Editor'),
  ('d0000000-0000-0000-0000-000000000002','dr.to-deactivate@rch.test','editor',true,'Soon Inactive');

DELETE FROM public.snapshot_versions;
DELETE FROM public.audit_log;

\echo 'Seed complete. Beginning deactivation race tests.'

-- =============================================================================
-- SECTION A: Sequential tests
-- =============================================================================

-- ── Test DR1: Admin deactivated BEFORE publish begins ─────────────────────────
-- Deactivate the admin first, then attempt to publish.
-- EXPECTED: publish fails with FORBIDDEN (is_active check catches it)
\echo ''
\echo 'TEST DR1: Admin deactivated before publish — SHOULD FAIL: FORBIDDEN'
UPDATE public.admin_profiles SET is_active = false WHERE id = 'd0000000-0000-0000-0000-000000000002';

BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.publish_snapshot(
  'd0000000-0000-0000-0000-000000000002'::UUID,
  'snapshots/dr1-deactivated.json', 'sha256-dr1', 1024, 1, 'Deactivated admin publish', '{}'::JSONB
) AS dr1_result;
ROLLBACK;
\echo 'DR1 expected: ERROR: FORBIDDEN: actor ... is deactivated'
SELECT snapshot_key FROM public.snapshot_versions WHERE status='active';
\echo 'DR1 expected: 0 active rows'

-- Re-activate for next tests
UPDATE public.admin_profiles SET is_active = true WHERE id = 'd0000000-0000-0000-0000-000000000002';

-- ── Test DR2: Admin is active at publish start, FOR SHARE test ────────────────
-- Verifies that a successful publish records the correct actor and
-- the FOR SHARE lock is released after the transaction.
\echo ''
\echo 'TEST DR2: Active admin publishes successfully — FOR SHARE lock released on COMMIT'
BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.publish_snapshot(
  'd0000000-0000-0000-0000-000000000001'::UUID,
  'snapshots/dr2-valid.json', 'sha256-dr2', 10240, 1, 'Valid publish with FOR SHARE', '{}'::JSONB
) AS dr2_result;
COMMIT;
\echo 'DR2 expected: succeed; 1 active row'
SELECT snapshot_key, status, published_by FROM public.snapshot_versions WHERE status='active';
-- After COMMIT, FOR SHARE lock is released. Deactivation can now proceed.

-- ── Test DR3: Admin deactivated AFTER publish commits ─────────────────────────
-- Verifies the system is consistent after post-commit deactivation.
-- The snapshot remains active (it was validly published).
-- A subsequent publish attempt by the deactivated admin will fail.
\echo ''
\echo 'TEST DR3: Admin deactivated after publish committed — subsequent publish fails'
UPDATE public.admin_profiles SET is_active = false WHERE id = 'd0000000-0000-0000-0000-000000000001';

BEGIN;
SET LOCAL ROLE test_service_role;
SELECT cms.publish_snapshot(
  'd0000000-0000-0000-0000-000000000001'::UUID,
  'snapshots/dr3-post-deactivation.json', 'sha256-dr3', 1024, 1, 'Post-deactivation publish', '{}'::JSONB
) AS dr3_result;
ROLLBACK;
\echo 'DR3 expected: ERROR: FORBIDDEN: actor ... is deactivated'
SELECT snapshot_key, status FROM public.snapshot_versions WHERE status='active';
\echo 'DR3 expected: dr2-valid.json still active (unchanged)'

-- Restore for cleanup
UPDATE public.admin_profiles SET is_active = true WHERE id = 'd0000000-0000-0000-0000-000000000001';

-- =============================================================================
-- SECTION B: Concurrent deactivation race test — NOT EXECUTED
-- =============================================================================
\echo ''
\echo '============================================================'
\echo 'SECTION B: Concurrent Deactivation Race — NOT EXECUTED'
\echo 'Requires two simultaneous psql sessions.'
\echo '============================================================'

-- The FOR SHARE lock in cms.publish_snapshot() on the admin_profiles row means:
-- If publish transaction T1 holds FOR SHARE on admin d0000000-...0001,
-- then a concurrent UPDATE SET is_active=false on the same row will BLOCK
-- until T1 commits or rolls back.
-- After T1 commits, the deactivation proceeds. The publish is recorded
-- with the admin being active AT THE TIME OF PUBLISH (correct behavior).
-- A subsequent publish attempt by the now-deactivated admin will fail.

\echo ''
\echo 'To run the concurrent test, open two psql sessions against cms_poc_15_test:'
\echo ''
\echo 'TERMINAL 1 (simulate publish begin, hold transaction open):'
\echo '  BEGIN;'
\echo '  -- Manually step through publish_snapshot (or just hold a FOR SHARE lock):'
\echo '  SELECT * FROM public.admin_profiles'
\echo '    WHERE id = ''d0000000-0000-0000-0000-000000000001'' FOR SHARE;'
\echo '  -- DO NOT COMMIT YET. Keep this terminal open.'
\echo ''
\echo 'TERMINAL 2 (simulate concurrent deactivation while publish is running):'
\echo '  -- This will BLOCK until Terminal 1 commits or rolls back:'
\echo '  UPDATE public.admin_profiles SET is_active = false'
\echo '    WHERE id = ''d0000000-0000-0000-0000-000000000001'';'
\echo ''
\echo 'TERMINAL 1 (complete the publish transaction):'
\echo '  COMMIT;'
\echo ''
\echo 'EXPECTED OUTCOMES:'
\echo '  - Terminal 2 UPDATE unblocks after Terminal 1 COMMITs'
\echo '  - The publish was recorded with admin active (correct)'
\echo '  - Admin is now deactivated for all future operations'
\echo '  - Run a second publish attempt in Terminal 1 → should fail FORBIDDEN'
\echo ''
\echo 'This test requires two simultaneous psql connections.'
\echo 'STATUS: NOT EXECUTED — provide exact commands above for manual verification.'

-- =============================================================================
-- SECTION A RESULTS SUMMARY
-- =============================================================================
\echo ''
\echo '============================================================'
\echo 'Deactivation Race Test Summary (Section A)'
\echo '============================================================'
\echo 'DR1: Deactivated before publish      → EXPECTED: FORBIDDEN'
\echo 'DR2: Active admin publishes          → EXPECTED: succeed; FOR SHARE released on COMMIT'
\echo 'DR3: Deactivated after commit        → EXPECTED: subsequent publish FORBIDDEN'
\echo 'DR-B: Concurrent race               → NOT EXECUTED: instructions provided above'

