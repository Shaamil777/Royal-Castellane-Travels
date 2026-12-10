-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: rpc-privilege-tests.sql
-- Purpose: Phase 1.5 — Verify that EXECUTE privileges on publish/rollback RPCs
--          are granted ONLY to service_role (test_service_role) and NOT to
--          authenticated (test_authenticated) or anon (test_anon).
--
-- Prerequisite: Run corrected-publishing-functions.sql first.
-- Run with: psql -U postgres -d cms_poc_15_test -f rpc-privilege-tests.sql
-- =============================================================================

\set ON_ERROR_STOP off
\echo ''
\echo '============================================================'
\echo 'Phase 1.5 — RPC Privilege Verification Tests'
\echo '============================================================'

-- =============================================================================
-- TEST P1: test_authenticated CANNOT execute publish_snapshot()
-- EXPECTED: false (no EXECUTE privilege)
-- =============================================================================
\echo ''
\echo 'TEST P1: authenticated has NO EXECUTE on publish_snapshot()'
\echo 'EXPECTED: false'
SELECT has_function_privilege(
  'test_authenticated',
  'cms.publish_snapshot(uuid,text,text,bigint,integer,text,jsonb)',
  'EXECUTE'
) AS p1_authenticated_can_publish;
-- EXPECTED: false

-- =============================================================================
-- TEST P2: test_anon CANNOT execute publish_snapshot()
-- EXPECTED: false
-- =============================================================================
\echo ''
\echo 'TEST P2: anon has NO EXECUTE on publish_snapshot()'
\echo 'EXPECTED: false'
SELECT has_function_privilege(
  'test_anon',
  'cms.publish_snapshot(uuid,text,text,bigint,integer,text,jsonb)',
  'EXECUTE'
) AS p2_anon_can_publish;
-- EXPECTED: false

-- =============================================================================
-- TEST P3: PUBLIC (via postgres role) CANNOT execute publish_snapshot()
-- EXPECTED: false (PUBLIC EXECUTE was revoked)
-- =============================================================================
\echo ''
\echo 'TEST P3: PUBLIC has NO EXECUTE on publish_snapshot()'
\echo 'EXPECTED: false'
SELECT has_function_privilege(
  'public',
  'cms.publish_snapshot(uuid,text,text,bigint,integer,text,jsonb)',
  'EXECUTE'
) AS p3_public_can_publish;
-- EXPECTED: false

-- =============================================================================
-- TEST P4: test_service_role CAN execute publish_snapshot()
-- EXPECTED: true
-- =============================================================================
\echo ''
\echo 'TEST P4: service_role HAS EXECUTE on publish_snapshot()'
\echo 'EXPECTED: true'
SELECT has_function_privilege(
  'test_service_role',
  'cms.publish_snapshot(uuid,text,text,bigint,integer,text,jsonb)',
  'EXECUTE'
) AS p4_service_role_can_publish;
-- EXPECTED: true

-- =============================================================================
-- TEST P5: test_authenticated CANNOT execute rollback_snapshot()
-- EXPECTED: false
-- =============================================================================
\echo ''
\echo 'TEST P5: authenticated has NO EXECUTE on rollback_snapshot()'
\echo 'EXPECTED: false'
SELECT has_function_privilege(
  'test_authenticated',
  'cms.rollback_snapshot(uuid,uuid,text)',
  'EXECUTE'
) AS p5_authenticated_can_rollback;
-- EXPECTED: false

-- =============================================================================
-- TEST P6: test_service_role CAN execute rollback_snapshot()
-- EXPECTED: true
-- =============================================================================
\echo ''
\echo 'TEST P6: service_role HAS EXECUTE on rollback_snapshot()'
\echo 'EXPECTED: true'
SELECT has_function_privilege(
  'test_service_role',
  'cms.rollback_snapshot(uuid,uuid,text)',
  'EXECUTE'
) AS p6_service_role_can_rollback;
-- EXPECTED: true

-- =============================================================================
-- TEST P7: test_authenticated CAN execute update_enquiry_status()
-- (enquiry updates are still via authenticated path, not service-role)
-- EXPECTED: true
-- =============================================================================
\echo ''
\echo 'TEST P7: authenticated HAS EXECUTE on update_enquiry_status()'
\echo 'EXPECTED: true'
SELECT has_function_privilege(
  'test_authenticated',
  'cms.update_enquiry_status(uuid,text)',
  'EXECUTE'
) AS p7_authenticated_can_update_enquiry;
-- EXPECTED: true

-- =============================================================================
-- TEST P8: test_authenticated has NO direct UPDATE on enquiries table
-- EXPECTED: false (only the SECURITY DEFINER function can update)
-- =============================================================================
\echo ''
\echo 'TEST P8: authenticated has NO direct UPDATE on enquiries'
\echo 'EXPECTED: false'
SELECT has_table_privilege(
  'test_authenticated',
  'public.enquiries',
  'UPDATE'
) AS p8_authenticated_direct_enquiry_update;
-- EXPECTED: false

-- =============================================================================
-- TEST P9: test_authenticated has NO direct INSERT on audit_log
-- EXPECTED: false
-- =============================================================================
\echo ''
\echo 'TEST P9: authenticated has NO direct INSERT on audit_log'
\echo 'EXPECTED: false'
SELECT has_table_privilege(
  'test_authenticated',
  'public.audit_log',
  'INSERT'
) AS p9_authenticated_direct_audit_insert;
-- EXPECTED: false

-- =============================================================================
-- TEST P10: test_authenticated has NO direct INSERT on snapshot_versions
-- EXPECTED: false
-- =============================================================================
\echo ''
\echo 'TEST P10: authenticated has NO direct INSERT on snapshot_versions'
\echo 'EXPECTED: false'
SELECT has_table_privilege(
  'test_authenticated',
  'public.snapshot_versions',
  'INSERT'
) AS p10_authenticated_direct_snapshot_insert;
-- EXPECTED: false

-- =============================================================================
-- TEST P11: test_cms_internal has required privileges on snapshot_versions
-- EXPECTED: true for SELECT, INSERT, UPDATE; false for DELETE
-- =============================================================================
\echo ''
\echo 'TEST P11: cms_internal privileges on snapshot_versions'
\echo 'EXPECTED: SELECT=true, INSERT=true, UPDATE=true, DELETE=false'
SELECT
  has_table_privilege('test_cms_internal','public.snapshot_versions','SELECT') AS select_ok,
  has_table_privilege('test_cms_internal','public.snapshot_versions','INSERT') AS insert_ok,
  has_table_privilege('test_cms_internal','public.snapshot_versions','UPDATE') AS update_ok,
  has_table_privilege('test_cms_internal','public.snapshot_versions','DELETE') AS delete_should_be_false;
-- EXPECTED: true, true, true, false

-- =============================================================================
-- TEST P12: test_cms_internal has required privileges on audit_log
-- EXPECTED: INSERT=true; UPDATE=false; DELETE=false
-- =============================================================================
\echo ''
\echo 'TEST P12: cms_internal privileges on audit_log'
\echo 'EXPECTED: INSERT=true, UPDATE=false, DELETE=false'
SELECT
  has_table_privilege('test_cms_internal','public.audit_log','INSERT') AS insert_ok,
  has_table_privilege('test_cms_internal','public.audit_log','UPDATE') AS update_should_be_false,
  has_table_privilege('test_cms_internal','public.audit_log','DELETE') AS delete_should_be_false;
-- EXPECTED: true, false, false

-- =============================================================================
-- SUMMARY
-- =============================================================================
\echo ''
\echo '============================================================'
\echo 'Privilege Test Summary'
\echo '============================================================'
\echo 'P1-P3: authenticated and anon CANNOT call publish  → EXPECTED: false'
\echo 'P4:    service_role CAN call publish               → EXPECTED: true'
\echo 'P5:    authenticated CANNOT call rollback          → EXPECTED: false'
\echo 'P6:    service_role CAN call rollback              → EXPECTED: true'
\echo 'P7:    authenticated CAN call update_enquiry       → EXPECTED: true'
\echo 'P8-P10: no direct table access for authenticated   → EXPECTED: false'
\echo 'P11:   cms_internal can SELECT/INSERT/UPDATE snapshots but not DELETE'
\echo 'P12:   cms_internal can INSERT audit_log but not UPDATE/DELETE'
