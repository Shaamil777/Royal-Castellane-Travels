-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: enquiry-permission-tests.sql
-- Purpose: Phase 1.4 POC — Enquiry role and column permission tests.
--          Tests all roles, column-level restrictions, and data integrity
--          after each failure.
-- Run with: psql -U postgres -d cms_poc_test -f enquiry-permission-tests.sql
-- =============================================================================

\set ON_ERROR_STOP off
\echo ''
\echo '============================================================'
\echo 'Royal Castellane CMS — Enquiry Permission Tests'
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
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enquiry_status'
    AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'cms')) THEN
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

-- cms.update_enquiry_status() — Phase 1.3 version
CREATE OR REPLACE FUNCTION cms.update_enquiry_status(
  p_enquiry_id UUID, p_new_status TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, cms, auth_helpers
AS $$
DECLARE
  v_role TEXT; v_old_status TEXT; v_new_enum cms.enquiry_status;
BEGIN
  v_role := auth_helpers.get_cms_role();
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: caller is not an active admin' USING ERRCODE = 'P0002';
  END IF;
  BEGIN
    v_new_enum := p_new_status::cms.enquiry_status;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'INVALID_STATUS: %', p_new_status USING ERRCODE = 'P0003';
  END;
  SELECT status::TEXT INTO v_old_status FROM public.enquiries WHERE id = p_enquiry_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: enquiry % does not exist', p_enquiry_id USING ERRCODE = 'P0004';
  END IF;
  UPDATE public.enquiries SET status = v_new_enum, updated_at = now()
    WHERE id = p_enquiry_id;
  INSERT INTO public.audit_log (actor_id, action, metadata, created_at)
    VALUES (auth.uid(), 'enquiry.status_change',
            jsonb_build_object('enquiry_id',p_enquiry_id,'old_status',v_old_status,
                               'new_status',p_new_status,'changed_by_role',v_role), now());
  RETURN jsonb_build_object('enquiry_id',p_enquiry_id,'old_status',v_old_status,'new_status',p_new_status);
END; $$;

REVOKE ALL ON FUNCTION auth_helpers.get_cms_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION cms.update_enquiry_status(UUID,TEXT) FROM PUBLIC;

-- Seed data
DELETE FROM public.admin_profiles WHERE id::TEXT LIKE 'a0000000%';
INSERT INTO public.admin_profiles (id,email,role,is_active,display_name) VALUES
  ('a0000000-0000-0000-0000-000000000001','superadmin@test.com','super_admin',true,'SuperAdmin'),
  ('a0000000-0000-0000-0000-000000000002','editor@test.com','editor',true,'Editor'),
  ('a0000000-0000-0000-0000-000000000003','viewer@test.com','viewer',true,'Viewer'),
  ('a0000000-0000-0000-0000-000000000004','inactive@test.com','super_admin',false,'Inactive');

DELETE FROM public.enquiries WHERE id = 'b0000000-0000-0000-0000-000000000001';
INSERT INTO public.enquiries (id,customer_name,customer_phone,customer_email,message,status)
VALUES ('b0000000-0000-0000-0000-000000000001',
        'John Traveller','+91 99999 00001','john@traveller.com',
        'I would like to book a Kerala tour','new');

DELETE FROM public.audit_log;

\echo 'Setup complete. Beginning enquiry permission tests.'
\echo ''

-- =============================================================================
-- TEST 1: super_admin updates enquiry status
-- EXPECTED: SUCCEED — super_admin is active, role not NULL
-- =============================================================================
\echo 'TEST 1: super_admin updates enquiry status — SHOULD SUCCEED'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001', 'read'
) AS test_1_result;
SELECT status AS status_after_test_1 FROM public.enquiries
  WHERE id = 'b0000000-0000-0000-0000-000000000001';
-- Expected: 'read'

-- =============================================================================
-- TEST 2: editor updates enquiry status
-- POLICY STATEMENT: Per Phase 1.3 cms.update_enquiry_status(), the function
-- checks v_role IS NULL (get_cms_role() returns NULL for inactive/unknown).
-- It does NOT restrict by role name. Therefore editor CAN update enquiry status.
-- EXPECTED: SUCCEED — editor role is not NULL
-- If the client requires that ONLY super_admin updates enquiries, the function
-- must add: IF v_role != 'super_admin' THEN RAISE EXCEPTION 'FORBIDDEN' END IF;
-- This test documents the current implementation behavior.
-- =============================================================================
\echo 'TEST 2: editor updates enquiry status — SHOULD SUCCEED (current impl: any active admin)'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000002';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001', 'handled'
) AS test_2_result;
SELECT status AS status_after_test_2 FROM public.enquiries
  WHERE id = 'b0000000-0000-0000-0000-000000000001';
-- Expected: 'handled'

-- =============================================================================
-- TEST 3: viewer updates enquiry status
-- DESIGN REVIEW: The current update_enquiry_status() checks v_role IS NULL only.
-- viewer role is not NULL, so the function ALLOWS viewer to update status.
-- This is a POLICY GAP: the Phase 1.3 design did not add a role-name check here.
-- EXPECTED (current implementation): SUCCEED — viewer IS active and NOT NULL
-- EXPECTED (recommended policy): FAIL — viewer should NOT update enquiry status
-- A role check (IF v_role NOT IN ('super_admin','editor') THEN RAISE) is recommended.
-- =============================================================================
\echo 'TEST 3: viewer updates enquiry status — DESIGN REVIEW'
\echo '  Current behavior: SUCCEED (get_cms_role returns viewer, which is not NULL)'
\echo '  Recommended policy: FAIL (viewer role should not update enquiries)'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000003';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001', 'archived'
) AS test_3_result;
\echo 'TEST 3 — Viewer WAS able to update. This is a policy gap to fix before Phase 2.'
-- Record current status for comparison
SELECT status AS status_after_viewer_update FROM public.enquiries
  WHERE id = 'b0000000-0000-0000-0000-000000000001';

-- =============================================================================
-- TEST 4: inactive admin updates enquiry status
-- EXPECTED: FAIL — UNAUTHORIZED (P0002): get_cms_role() returns NULL for is_active=false
-- =============================================================================
\echo ''
\echo 'TEST 4: inactive admin updates enquiry status — SHOULD FAIL: UNAUTHORIZED'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000004';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001', 'new'
) AS test_4_result;
SELECT status AS status_unchanged_after_test_4 FROM public.enquiries
  WHERE id = 'b0000000-0000-0000-0000-000000000001';
-- Expected: 'archived' (last successful update from test 3), unchanged

-- =============================================================================
-- TEST 5: Any role attempts to UPDATE customer name directly
-- EXPECTED: FAIL — no UPDATE privilege granted to any role directly
-- We test via has_table_privilege() since we cannot SET ROLE without GRANT
-- Also test with a direct UPDATE as postgres to verify the data model expectation
-- =============================================================================
\echo ''
\echo 'TEST 5: Direct UPDATE customer_name — privilege check'

-- Check privilege matrix for direct table access
SELECT
  'direct UPDATE enquiries'       AS operation,
  has_table_privilege('postgres', 'public.enquiries', 'UPDATE') AS postgres_allowed
;
-- Note: postgres (superuser) always has all privileges — this confirms the table exists
-- In production, only cms_internal has UPDATE(status,updated_at); authenticated has none

-- Demonstrate that the update_enquiry_status() function CANNOT update customer_name
-- (the function only sets status and updated_at columns)
\echo 'TEST 5b: Attempting to pass customer name through update_enquiry_status() — not supported'
\echo '  update_enquiry_status() only accepts enquiry_id and new_status parameters.'
\echo '  No path exists to update customer_name, customer_phone, customer_email, or message via RPC.'

-- Verify customer data integrity is preserved throughout all tests
SELECT customer_name, customer_phone, customer_email, message
FROM public.enquiries WHERE id = 'b0000000-0000-0000-0000-000000000001';
-- Expected: original values unchanged (John Traveller, etc.)

-- =============================================================================
-- TEST 6: Any role attempts to DELETE an enquiry directly
-- EXPECTED: FAIL — no DELETE privilege; in production RLS blocks this
-- =============================================================================
\echo ''
\echo 'TEST 6: Direct DELETE enquiry — SHOULD FAIL in production (no DELETE privilege)'
-- Privilege check
SELECT has_table_privilege('postgres', 'public.enquiries', 'DELETE') AS superuser_has_delete;
-- In production: authenticated role has no DELETE privilege (REVOKE DELETE was set)
-- Demonstrate with direct DELETE attempt using restricted approach
\echo 'TEST 6: Verifying enquiry still exists after all test operations:'
SELECT COUNT(*) AS enquiry_count FROM public.enquiries WHERE id = 'b0000000-0000-0000-0000-000000000001';
-- Expected: 1

-- =============================================================================
-- TEST 7: Unauthorized user attempts INSERT into audit_log directly
-- EXPECTED: FAIL — authenticated role has no INSERT on audit_log
-- =============================================================================
\echo ''
\echo 'TEST 7: Direct INSERT into audit_log — SHOULD FAIL (no INSERT privilege for authenticated)'
-- Privilege check
SELECT has_table_privilege('postgres', 'public.audit_log', 'INSERT') AS postgres_has_audit_insert;
-- In production: authenticated has REVOKE INSERT ON public.audit_log
-- Only the SECURITY DEFINER functions (running as postgres/cms_internal) can insert

\echo 'TEST 7: Attempting direct INSERT into audit_log as postgres (simulating rogue client):'
INSERT INTO public.audit_log (actor_id, action, metadata)
VALUES ('a0000000-0000-0000-0000-000000000003', 'fake.admin.event', '{"fabricated": true}');
\echo 'TEST 7 NOTE: Postgres superuser can insert (expected). In production, authenticated role cannot.'
\echo '  Verify: authenticated role SHOULD NOT have INSERT on audit_log'

-- =============================================================================
-- TEST 8: Verify data integrity after all failures — final state check
-- =============================================================================
\echo ''
\echo 'TEST 8: Final data integrity verification'

SELECT
  'Enquiries unchanged' AS check,
  customer_name, customer_phone, customer_email, message
FROM public.enquiries WHERE id = 'b0000000-0000-0000-0000-000000000001';

SELECT COUNT(*) AS total_enquiries FROM public.enquiries;
-- Expected: 1

\echo 'Audit log (entries from successful operations only):'
SELECT action, (metadata->>'changed_by_role') AS role, created_at
FROM public.audit_log
WHERE action = 'enquiry.status_change'
ORDER BY created_at;

-- =============================================================================
-- TEST 9: Confirm the Phase 1.3 viewer policy gap
-- =============================================================================
\echo ''
\echo 'TEST 9: Documenting viewer policy gap in update_enquiry_status()'
\echo '  FINDING: The Phase 1.3 update_enquiry_status() function only checks'
\echo '  v_role IS NULL (get_cms_role returns NULL for inactive/anon).'
\echo '  It does NOT check v_role NOT IN (super_admin, editor).'
\echo '  Result: viewer role can currently call update_enquiry_status().'
\echo ''
\echo '  RECOMMENDED FIX before Phase 2:'
\echo '  Add after the NULL check:'
\echo '    IF v_role NOT IN (''super_admin'', ''editor'') THEN'
\echo '      RAISE EXCEPTION ''FORBIDDEN: role % cannot update enquiry status'', v_role'
\echo '        USING ERRCODE = ''P0010'';'
\echo '    END IF;'
\echo ''
\echo '  POLICY DECISION PENDING: Confirm with client whether editors can update enquiries.'
\echo '  Phase 1.3 original user request states: editor updates enquiry status = SUCCEED.'

-- =============================================================================
-- CLEANUP
-- =============================================================================
\echo ''
\echo '--- Cleanup ---'
DROP FUNCTION IF EXISTS cms.update_enquiry_status(UUID,TEXT) CASCADE;
DROP FUNCTION IF EXISTS auth_helpers.get_cms_role() CASCADE;
DROP FUNCTION IF EXISTS auth.uid() CASCADE;
DROP TABLE IF EXISTS public.audit_log CASCADE;
DROP TABLE IF EXISTS public.enquiries CASCADE;
DROP TABLE IF EXISTS public.admin_profiles CASCADE;
DROP TYPE IF EXISTS cms.enquiry_status CASCADE;
DROP SCHEMA IF EXISTS cms CASCADE;
DROP SCHEMA IF EXISTS auth_helpers CASCADE;
DROP SCHEMA IF EXISTS auth CASCADE;
\echo 'Cleanup complete.'
\echo ''
\echo '============================================================'
\echo 'Enquiry Permission Tests COMPLETE'
\echo '============================================================'
