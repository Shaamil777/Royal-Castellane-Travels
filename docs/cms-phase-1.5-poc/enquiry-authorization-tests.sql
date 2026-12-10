-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: enquiry-authorization-tests.sql
-- Purpose: Phase 1.5 — Enquiry role authorization tests.
--          Verifies the Phase 1.5 viewer fix and all role boundaries.
--
-- Prerequisite: Run corrected-enquiry-function.sql first.
-- Run with: psql -U postgres -d cms_poc_15_test -f enquiry-authorization-tests.sql
-- =============================================================================

\set ON_ERROR_STOP off
\echo ''
\echo '============================================================'
\echo 'Phase 1.5 — Enquiry Authorization Tests'
\echo '============================================================'

-- =============================================================================
-- SETUP
-- =============================================================================
-- Use INSERT ... ON CONFLICT to upsert by id (avoids email unique constraint
-- collision with rows seeded by publishing-authorization-tests.sql).
-- Using distinct emails prefixed with 'enq.' to avoid cross-test collisions.
INSERT INTO public.admin_profiles (id, email, role, is_active, display_name) VALUES
  ('c0000000-0000-0000-0000-000000000001','enq.superadmin@rch.test','super_admin',true,'Super Admin'),
  ('c0000000-0000-0000-0000-000000000002','enq.editor@rch.test',    'editor',     true,'Editor'),
  ('c0000000-0000-0000-0000-000000000003','enq.viewer@rch.test',    'viewer',     true,'Viewer'),
  ('c0000000-0000-0000-0000-000000000004','enq.inactive@rch.test',  'editor',     false,'Inactive Editor')
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  is_active = EXCLUDED.is_active,
  display_name = EXCLUDED.display_name;

INSERT INTO public.enquiries (id, customer_name, customer_phone, customer_email, message, status)
VALUES (
  'e0000000-0000-0000-0000-000000000001',
  'Alice Traveller', '+91 9999 00001', 'alice@example.com',
  'I want to book the Kerala tour.', 'new'
)
ON CONFLICT (id) DO UPDATE SET status = 'new';

DELETE FROM public.audit_log;

\echo 'Seed complete. Beginning enquiry authorization tests.'

-- =============================================================================
-- TEST EA1: super_admin updates enquiry status → SHOULD SUCCEED
-- =============================================================================
\echo ''
\echo 'TEST EA1: super_admin updates enquiry status — SHOULD SUCCEED'
BEGIN;
SET LOCAL "request.jwt.claim.sub" = 'c0000000-0000-0000-0000-000000000001';
SELECT cms.update_enquiry_status(
  'e0000000-0000-0000-0000-000000000001'::UUID, 'read'
) AS ea1_result;
COMMIT;
SELECT status FROM public.enquiries WHERE id = 'e0000000-0000-0000-0000-000000000001';
\echo 'EA1 expected: status = read'
SELECT action, actor_id, metadata FROM public.audit_log ORDER BY created_at;
\echo 'EA1 expected: 1 audit log entry with actor_id = c0000000-...0001'

-- =============================================================================
-- TEST EA2: editor updates enquiry status → SHOULD SUCCEED
-- (Phase 1.5 policy: editor is in the allowed list)
-- =============================================================================
\echo ''
\echo 'TEST EA2: editor updates enquiry status — SHOULD SUCCEED'
BEGIN;
SET LOCAL "request.jwt.claim.sub" = 'c0000000-0000-0000-0000-000000000002';
SELECT cms.update_enquiry_status(
  'e0000000-0000-0000-0000-000000000001'::UUID, 'handled'
) AS ea2_result;
COMMIT;
SELECT status FROM public.enquiries WHERE id = 'e0000000-0000-0000-0000-000000000001';
\echo 'EA2 expected: status = handled'

-- =============================================================================
-- TEST EA3: viewer attempts to update enquiry status → SHOULD FAIL (Phase 1.5 fix)
-- EXPECTED: ERROR: FORBIDDEN: role viewer cannot update enquiry status (P0010)
-- Phase 1.4 showed this INCORRECTLY SUCCEEDED. Phase 1.5 must fix this.
-- =============================================================================
\echo ''
\echo 'TEST EA3: viewer updates enquiry status — SHOULD FAIL: FORBIDDEN (P0010) [PHASE 1.5 FIX]'
BEGIN;
SET LOCAL "request.jwt.claim.sub" = 'c0000000-0000-0000-0000-000000000003';
SELECT cms.update_enquiry_status(
  'e0000000-0000-0000-0000-000000000001'::UUID, 'archived'
) AS ea3_result;
ROLLBACK;
\echo 'EA3 expected: ERROR: FORBIDDEN: role viewer cannot update enquiry status'
SELECT status FROM public.enquiries WHERE id = 'e0000000-0000-0000-0000-000000000001';
\echo 'EA3 status: EXPECTED handled (unchanged from EA2)'

-- =============================================================================
-- TEST EA4: inactive admin attempts update → SHOULD FAIL (get_cms_role returns NULL)
-- EXPECTED: ERROR: UNAUTHORIZED: no active admin profile found (P0005)
-- =============================================================================
\echo ''
\echo 'TEST EA4: inactive editor updates enquiry — SHOULD FAIL: UNAUTHORIZED (P0005)'
BEGIN;
SET LOCAL "request.jwt.claim.sub" = 'c0000000-0000-0000-0000-000000000004';
SELECT cms.update_enquiry_status(
  'e0000000-0000-0000-0000-000000000001'::UUID, 'archived'
) AS ea4_result;
ROLLBACK;
\echo 'EA4 expected: ERROR: UNAUTHORIZED: no active admin profile found'
SELECT status FROM public.enquiries WHERE id = 'e0000000-0000-0000-0000-000000000001';
\echo 'EA4 status: EXPECTED handled (unchanged)'

-- =============================================================================
-- TEST EA5: Anonymous (no JWT) attempts update → SHOULD FAIL: UNAUTHORIZED (P0005)
-- =============================================================================
\echo ''
\echo 'TEST EA5: anonymous (no JWT) updates enquiry — SHOULD FAIL: UNAUTHORIZED (P0005)'
BEGIN;
RESET "request.jwt.claim.sub";
SET LOCAL "request.jwt.claim.sub" = '';
SELECT cms.update_enquiry_status(
  'e0000000-0000-0000-0000-000000000001'::UUID, 'archived'
) AS ea5_result;
ROLLBACK;
\echo 'EA5 expected: ERROR: UNAUTHORIZED or UUID parse error from NULL auth.uid()'

-- =============================================================================
-- TEST EA6: Any role attempts direct UPDATE on customer fields → SHOULD FAIL
-- (No role has column-level UPDATE on customer_name, customer_phone, etc.)
-- =============================================================================
\echo ''
\echo 'TEST EA6: direct UPDATE on customer_name — SHOULD FAIL: permission denied'
BEGIN;
SET LOCAL ROLE test_authenticated;
UPDATE public.enquiries
   SET customer_name = 'Hacked Name'
 WHERE id = 'e0000000-0000-0000-0000-000000000001';
ROLLBACK;
\echo 'EA6 expected: ERROR: permission denied for table enquiries'
SELECT customer_name FROM public.enquiries WHERE id = 'e0000000-0000-0000-0000-000000000001';
\echo 'EA6 expected: customer_name = Alice Traveller (unchanged)'

-- =============================================================================
-- TEST EA7: Any role attempts direct DELETE on enquiries → SHOULD FAIL
-- =============================================================================
\echo ''
\echo 'TEST EA7: direct DELETE enquiry — SHOULD FAIL: permission denied'
BEGIN;
SET LOCAL ROLE test_authenticated;
DELETE FROM public.enquiries WHERE id = 'e0000000-0000-0000-0000-000000000001';
ROLLBACK;
\echo 'EA7 expected: ERROR: permission denied for table enquiries'
SELECT COUNT(*) AS enquiry_count FROM public.enquiries WHERE id = 'e0000000-0000-0000-0000-000000000001';
\echo 'EA7 expected: enquiry_count = 1 (not deleted)'

-- =============================================================================
-- TEST EA8: Any role attempts direct INSERT into audit_log → SHOULD FAIL
-- =============================================================================
\echo ''
\echo 'TEST EA8: direct INSERT into audit_log — SHOULD FAIL: permission denied'
BEGIN;
SET LOCAL ROLE test_authenticated;
INSERT INTO public.audit_log (actor_id, action, metadata)
VALUES ('c0000000-0000-0000-0000-000000000001', 'fake.action', '{}');
ROLLBACK;
\echo 'EA8 expected: ERROR: permission denied for table audit_log'
SELECT COUNT(*) AS total_audit_entries FROM public.audit_log;
\echo 'EA8 expected: only entries from EA1 and EA2 (2 entries)'

-- =============================================================================
-- TEST EA9: Verify customer data integrity after all test operations
-- =============================================================================
\echo ''
\echo 'TEST EA9: Customer data integrity check after all tests'
SELECT customer_name, customer_phone, customer_email, message, status
  FROM public.enquiries WHERE id = 'e0000000-0000-0000-0000-000000000001';
\echo 'EA9 expected:'
\echo '  customer_name  = Alice Traveller (unchanged by any test)'
\echo '  customer_phone = +91 9999 00001  (unchanged)'
\echo '  customer_email = alice@example.com (unchanged)'
\echo '  message        = I want to book the Kerala tour. (unchanged)'
\echo '  status         = handled (set by EA2, unchanged by EA3-EA8 failures)'

-- =============================================================================
-- SUMMARY
-- =============================================================================
\echo ''
\echo '============================================================'
\echo 'Enquiry Authorization Test Summary'
\echo '============================================================'
\echo 'EA1: super_admin updates status       → EXPECTED: succeed'
\echo 'EA2: editor updates status            → EXPECTED: succeed'
\echo 'EA3: viewer updates status            → EXPECTED: FORBIDDEN P0010 [PHASE 1.5 FIX]'
\echo 'EA4: inactive admin updates           → EXPECTED: UNAUTHORIZED P0005'
\echo 'EA5: anonymous updates                → EXPECTED: UNAUTHORIZED'
\echo 'EA6: direct UPDATE customer_name      → EXPECTED: permission denied'
\echo 'EA7: direct DELETE enquiry            → EXPECTED: permission denied'
\echo 'EA8: direct INSERT audit_log          → EXPECTED: permission denied'
\echo 'EA9: customer data intact             → EXPECTED: all original values preserved'
