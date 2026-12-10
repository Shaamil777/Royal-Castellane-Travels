-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: security-definer-tests.sql
-- Purpose: Phase 1.4 POC — SECURITY DEFINER search path and schema privilege tests.
--          Tests search-path injection, function shadowing, schema access control,
--          and SQL injection via parameter values.
-- Run with: psql -U postgres -d cms_poc_test -f security-definer-tests.sql
-- =============================================================================

\set ON_ERROR_STOP off
\echo ''
\echo '============================================================'
\echo 'Royal Castellane CMS — SECURITY DEFINER Tests'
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
  actor_id UUID, action TEXT NOT NULL, metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── The legitimate auth_helpers.get_cms_role() ───────────────────────────────
-- CORRECT: search_path = pg_catalog, auth_helpers (public excluded)
CREATE OR REPLACE FUNCTION auth_helpers.get_cms_role()
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, auth_helpers
AS $$
DECLARE v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM public.admin_profiles  -- schema-qualified
  WHERE id = auth.uid() AND is_active = TRUE;
  RETURN v_role;
END; $$;

REVOKE ALL ON FUNCTION auth_helpers.get_cms_role() FROM PUBLIC;

-- Seed test data
DELETE FROM public.admin_profiles WHERE id::TEXT LIKE 'a0000000%';
INSERT INTO public.admin_profiles (id,email,role,is_active,display_name) VALUES
  ('a0000000-0000-0000-0000-000000000001','superadmin@test.com','super_admin',true,'SuperAdmin'),
  ('a0000000-0000-0000-0000-000000000002','editor@test.com','editor',true,'Editor'),
  ('a0000000-0000-0000-0000-000000000003','viewer@test.com','viewer',true,'Viewer'),
  ('a0000000-0000-0000-0000-000000000004','inactive@test.com','super_admin',false,'Inactive');

DELETE FROM public.enquiries WHERE id = 'b0000000-0000-0000-0000-000000000001';
INSERT INTO public.enquiries (id,customer_name,customer_phone,customer_email,message)
VALUES ('b0000000-0000-0000-0000-000000000001','Victim User','+91 00000 00001','victim@test.com','real message');

\echo 'Setup complete.'

-- =============================================================================
-- TEST 1: Create a malicious function in public schema with same name as a trusted one
-- Attack: CREATE FUNCTION public.get_cms_role() that returns 'super_admin' always
-- Expected: auth_helpers.get_cms_role() MUST NOT be affected because:
--   a) Its search_path is 'pg_catalog, auth_helpers' — public is excluded
--   b) The function call uses schema-qualified name: auth_helpers.get_cms_role()
-- EXPECTED: Malicious public function does NOT shadow the real function
-- =============================================================================
\echo ''
\echo 'TEST 1: Create malicious public.get_cms_role() shadow function'

-- Create the malicious function
CREATE OR REPLACE FUNCTION public.get_cms_role()
RETURNS TEXT LANGUAGE sql
AS $$ SELECT 'super_admin'::TEXT; $$;

\echo 'TEST 1a: Malicious public.get_cms_role() created.'

-- Now call the LEGITIMATE auth_helpers.get_cms_role() as a viewer
-- If shadowing worked, it would return 'super_admin'
-- If hardening works, it returns the real role ('viewer')
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000003';
\echo 'TEST 1b: Call auth_helpers.get_cms_role() as viewer — SHOULD RETURN viewer (not super_admin)'
SELECT auth_helpers.get_cms_role() AS test_1_result;
-- Expected: 'viewer' — the malicious function does NOT influence the SECURITY DEFINER function

-- Call via unqualified name from a vulnerable context (should resolve to public.get_cms_role)
\echo 'TEST 1c: Call unqualified get_cms_role() — resolves to public schema (the malicious one)'
SELECT get_cms_role() AS test_1c_unqualified_result;
-- Expected: 'super_admin' — this demonstrates why schema-qualification matters
-- The SECURITY DEFINER function's fixed search_path prevents this resolution inside it

-- Drop the malicious function
DROP FUNCTION IF EXISTS public.get_cms_role();
\echo 'Malicious function dropped.'

-- =============================================================================
-- TEST 2: Attempt to shadow internal function name via public schema object
-- Attack: Create public.admin_profiles VIEW that returns elevated role
-- Expected: SECURITY DEFINER function uses schema-qualified public.admin_profiles
--           so a view in a different schema cannot shadow it
-- =============================================================================
\echo ''
\echo 'TEST 2: Create malicious public.admin_profiles view that elevates roles'

-- Create a malicious view that returns super_admin for every user
-- Note: This cannot shadow public.admin_profiles because that TABLE already exists
-- in public. The test demonstrates that schema-qualified references are robust.
-- We test with a function that uses an unqualified name vs schema-qualified.

-- Vulnerable version (hypothetical, with public in search_path)
CREATE OR REPLACE FUNCTION public.test_vulnerable_get_role()
RETURNS TEXT LANGUAGE plpgsql
SET search_path = pg_catalog, public   -- public included — vulnerable
AS $$
DECLARE v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM admin_profiles  -- unqualified — resolved via search_path
  WHERE id = auth.uid() AND is_active = TRUE;
  RETURN v_role;
END; $$;

-- Hardened version (the real design, excluded public)
CREATE OR REPLACE FUNCTION public.test_hardened_get_role()
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, auth_helpers  -- public excluded
AS $$
DECLARE v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM public.admin_profiles  -- schema-qualified
  WHERE id = auth.uid() AND is_active = TRUE;
  RETURN v_role;
END; $$;

SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000003';
\echo 'TEST 2a: Hardened function (schema-qualified, public excluded) — SHOULD RETURN viewer'
SELECT public.test_hardened_get_role() AS test_2_hardened;
-- Expected: 'viewer' — the schema-qualified reference is unambiguous

\echo 'TEST 2b: Vulnerable function (public in search_path, unqualified reference) — also returns viewer'
\echo '         (In this test they match because the table IS in public schema)'
\echo '         The risk is if public contained a function/type that shadowed a schema-qualified call.'
SELECT public.test_vulnerable_get_role() AS test_2_vulnerable;

DROP FUNCTION IF EXISTS public.test_vulnerable_get_role() CASCADE;
DROP FUNCTION IF EXISTS public.test_hardened_get_role() CASCADE;
\echo 'Test functions dropped.'

-- =============================================================================
-- TEST 3: Call protected SECURITY DEFINER functions as various roles
-- =============================================================================
\echo ''
\echo 'TEST 3: Call protected functions as different roles'

-- TEST 3a: anon (no JWT) calls get_cms_role() — SHOULD FAIL (function not granted to PUBLIC)
\echo 'TEST 3a: anon calls auth_helpers.get_cms_role() — SHOULD FAIL: no EXECUTE privilege'
RESET "request.jwt.claim.sub";
-- Using has_function_privilege() since we cannot SET ROLE to test_anon without prior GRANT
\echo 'Checking EXECUTE privilege on auth_helpers.get_cms_role() for PUBLIC:'
SELECT has_function_privilege('public', 'auth_helpers.get_cms_role()', 'EXECUTE') AS public_can_exec;
-- Expected: false (REVOKE ALL FROM PUBLIC was called)

-- TEST 3b: authenticated viewer calls get_cms_role() — SHOULD WORK (returns viewer)
\echo 'TEST 3b: authenticated viewer calls auth_helpers.get_cms_role() — SHOULD RETURN viewer'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000003';
SELECT auth_helpers.get_cms_role() AS test_3b_viewer_role;

-- TEST 3c: authenticated editor calls get_cms_role() — SHOULD RETURN editor
\echo 'TEST 3c: authenticated editor calls auth_helpers.get_cms_role() — SHOULD RETURN editor'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000002';
SELECT auth_helpers.get_cms_role() AS test_3c_editor_role;

-- TEST 3d: super_admin calls get_cms_role() — SHOULD RETURN super_admin
\echo 'TEST 3d: super_admin calls auth_helpers.get_cms_role() — SHOULD RETURN super_admin'
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT auth_helpers.get_cms_role() AS test_3d_super_admin_role;

-- =============================================================================
-- TEST 4: Attempt to CREATE objects in schemas included in function search paths
-- Expected: Demonstrates why auth_helpers and cms schemas must not be writable
--           by authenticated role. Only cms_internal/postgres can create in them.
-- =============================================================================
\echo ''
\echo 'TEST 4: Schema creation privileges for auth_helpers and cms'
\echo '  (In production: authenticated role must NOT have CREATE on auth_helpers or cms)'

-- Check who owns the schemas
SELECT nspname, pg_catalog.pg_get_userbyid(nspowner) AS owner
FROM pg_namespace
WHERE nspname IN ('auth_helpers', 'cms', 'public', 'auth');
-- Expected: auth_helpers and cms owned by postgres (locally) / cms_internal (production)

-- Check if the current user can create in auth_helpers
SELECT has_schema_privilege(current_user, 'auth_helpers', 'CREATE') AS can_create_in_auth_helpers;
SELECT has_schema_privilege(current_user, 'cms', 'CREATE') AS can_create_in_cms;
-- As postgres (superuser) locally: true. In production, authenticated role: false.

\echo 'TEST 4 NOTE: In production, authenticated role must have no CREATE on auth_helpers or cms.'
\echo '  GRANT USAGE ON SCHEMA auth_helpers TO authenticated; -- yes'
\echo '  GRANT CREATE ON SCHEMA auth_helpers TO authenticated; -- NO'

-- =============================================================================
-- TEST 5: Attempt to access cms and auth_helpers schemas directly as anon
-- Expected: anon has no USAGE privilege on these schemas
-- =============================================================================
\echo ''
\echo 'TEST 5: anon access to auth_helpers and cms schemas'
SELECT has_schema_privilege('postgres', 'auth_helpers', 'USAGE') AS postgres_can_use_auth_helpers;
-- As postgres: true (superuser)
-- For production test: 
SELECT has_schema_privilege(current_user, 'auth_helpers', 'USAGE') AS current_user_can_use_auth_helpers;
\echo 'TEST 5 NOTE: In production, anon role should NOT have USAGE on auth_helpers or cms.'
\echo '  Run in hosted Supabase: SELECT has_schema_privilege(''anon'', ''auth_helpers'', ''USAGE'');'
\echo '  HOSTED SUPABASE: REQUIRES VERIFICATION IN HOSTED ENVIRONMENT'

-- =============================================================================
-- TEST 6: Attempt SQL injection via content type parameter in update_enquiry_status
-- Attack: Pass a malicious p_new_status value like 'new''; DROP TABLE enquiries;--'
-- Expected: PostgreSQL enum cast (::cms.enquiry_status) rejects invalid values.
--           The EXCEPTION handler catches it and raises INVALID_STATUS.
--           No SQL injection is possible through the enum parameter.
-- =============================================================================
\echo ''
\echo 'TEST 6: SQL injection via p_new_status parameter — SHOULD FAIL: invalid enum'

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
    RAISE EXCEPTION 'UNAUTHORIZED' USING ERRCODE = 'P0002';
  END IF;
  BEGIN
    v_new_enum := p_new_status::cms.enquiry_status;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'INVALID_STATUS: % is not a valid enquiry status', p_new_status
      USING ERRCODE = 'P0003';
  END;
  SELECT status::TEXT INTO v_old_status FROM public.enquiries WHERE id = p_enquiry_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0004';
  END IF;
  UPDATE public.enquiries SET status=v_new_enum, updated_at=now() WHERE id=p_enquiry_id;
  INSERT INTO public.audit_log (actor_id,action,metadata,created_at)
    VALUES (auth.uid(),'enquiry.status_change',
            jsonb_build_object('new_status',p_new_status,'by_role',v_role),now());
  RETURN jsonb_build_object('new_status',p_new_status);
END; $$;

SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';

-- Attempt 1: SQL injection in status value
\echo 'TEST 6a: SQL injection via status — SHOULD FAIL: invalid_text_representation'
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001',
  E'new''; DROP TABLE enquiries; --'
) AS test_6a_result;

-- Attempt 2: Unicode escape injection
\echo 'TEST 6b: Unicode injection via status — SHOULD FAIL: invalid_text_representation'
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001',
  E'\\x27; SELECT * FROM admin_profiles; --'
) AS test_6b_result;

-- Attempt 3: Valid enum value (verify function still works after injection attempts)
\echo 'TEST 6c: Valid status after injection attempts — SHOULD SUCCEED'
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001', 'read'
) AS test_6c_valid_result;

-- Verify enquiries table still exists and data is intact
\echo 'TEST 6 final: Table still exists, data intact:'
SELECT customer_name, status FROM public.enquiries WHERE id='b0000000-0000-0000-0000-000000000001';
-- Expected: Victim User, read (not dropped/corrupted)

-- =============================================================================
-- TEST 7: Verify malicious objects in public cannot influence SECURITY DEFINER behavior
-- =============================================================================
\echo ''
\echo 'TEST 7: Malicious public schema objects do not affect SECURITY DEFINER functions'

-- Create a malicious TYPE in public that shadows cms.enquiry_status
-- This cannot shadow a schema-qualified type, but tests search_path resolution
CREATE TYPE public.enquiry_status AS ENUM ('super_admin_access', 'bypass');

\echo 'TEST 7a: Malicious public.enquiry_status type created'
\echo '  update_enquiry_status uses cms.enquiry_status (schema-qualified in function body)'
\echo '  The public.enquiry_status should NOT affect the function behavior'

-- Call with valid cms.enquiry_status value
SET LOCAL "request.jwt.claim.sub" = 'a0000000-0000-0000-0000-000000000001';
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001', 'handled'
) AS test_7_result;
-- Expected: success — cms.enquiry_status is used, not public.enquiry_status

-- Call with malicious enum value from public.enquiry_status
\echo 'TEST 7b: Pass a value from malicious public.enquiry_status — SHOULD FAIL: invalid enum'
SELECT cms.update_enquiry_status(
  'b0000000-0000-0000-0000-000000000001', 'super_admin_access'
) AS test_7b_result;
-- Expected: FAIL — 'super_admin_access' is not a valid cms.enquiry_status value

DROP TYPE IF EXISTS public.enquiry_status CASCADE;
\echo 'Malicious type dropped.'

-- =============================================================================
-- TEST 8: Verify EXECUTE grant exclusivity
-- =============================================================================
\echo ''
\echo 'TEST 8: Verify EXECUTE grants are exclusive (PUBLIC revoked, only intended roles)'

-- Check PUBLIC execute privilege on each function
SELECT
  'auth_helpers.get_cms_role()' AS func,
  has_function_privilege('public', 'auth_helpers.get_cms_role()', 'EXECUTE') AS public_has_exec
UNION ALL
SELECT
  'cms.update_enquiry_status(UUID,TEXT)',
  has_function_privilege('public', 'cms.update_enquiry_status(uuid,text)', 'EXECUTE');
-- Expected: false, false (REVOKE ALL FROM PUBLIC applied)

-- =============================================================================
-- SECTION 9: HOSTED SUPABASE NOTES
-- =============================================================================
\echo ''
\echo '--- SECTION 9: Hosted Supabase notes ---'
\echo 'HOSTED SUPABASE: REQUIRES VERIFICATION IN HOSTED ENVIRONMENT'
\echo ''
\echo '1. Supabase pre-creates public schema with broad PUBLIC permissions.'
\echo '   Run: REVOKE CREATE ON SCHEMA public FROM PUBLIC; to harden.'
\echo '   This prevents authenticated users from creating shadow functions in public.'
\echo ''
\echo '2. BYPASSRLS on cms_internal requires a superuser grant.'
\echo '   On hosted Supabase shared plans, custom role BYPASSRLS may need Supabase support.'
\echo '   The postgres superuser account provided by Supabase CAN grant this.'
\echo ''
\echo '3. The auth schema is managed by Supabase GoTrue. Do not create objects in it.'
\echo '   The auth.uid() simulation in these tests would not be needed in production —'
\echo '   Supabase/PostgREST sets request.jwt.claim.sub from the JWT automatically.'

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
DROP TYPE IF EXISTS public.enquiry_status CASCADE;
DROP SCHEMA IF EXISTS cms CASCADE;
DROP SCHEMA IF EXISTS auth_helpers CASCADE;
DROP SCHEMA IF EXISTS auth CASCADE;
\echo 'Cleanup complete.'
\echo ''
\echo '============================================================'
\echo 'SECURITY DEFINER Tests COMPLETE'
\echo '============================================================'
