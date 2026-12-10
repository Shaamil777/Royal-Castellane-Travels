-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: corrected-enquiry-function.sql
-- Purpose: Phase 1.5 — Corrected update_enquiry_status() with explicit
--          viewer role rejection.
--
-- CHANGE FROM PHASE 1.4:
--   Added explicit role check after the NULL/active check:
--     IF v_role NOT IN ('super_admin', 'editor') THEN RAISE FORBIDDEN
--   This closes the Phase 1.4 finding where active viewers could update
--   enquiry status because the NULL check alone did not block the 'viewer' string.
--
-- POLICY DECISION (explicit):
--   super_admin  → MAY update enquiry status
--   editor       → MAY update enquiry status
--   viewer       → DENIED (read-only role)
--   inactive     → DENIED
--   anonymous    → DENIED (no JWT, no admin_profiles row)
--
-- Run with: psql -U postgres -d cms_poc_15_test -f corrected-enquiry-function.sql
-- =============================================================================

\set ON_ERROR_STOP off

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
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enquiry_status'
    AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'cms')) THEN
    CREATE TYPE cms.enquiry_status AS ENUM ('new','read','handled','archived');
  END IF;
END $$;

-- Tables (idempotent)
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email        TEXT NOT NULL UNIQUE,
  role         TEXT NOT NULL CHECK (role IN ('super_admin','editor','viewer')),
  is_active    BOOLEAN NOT NULL DEFAULT true,
  display_name TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.enquiries (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name  TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  message        TEXT NOT NULL,
  status         cms.enquiry_status NOT NULL DEFAULT 'new',
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_log (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id   UUID,
  action     TEXT NOT NULL,
  metadata   JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Roles (idempotent)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'test_authenticated') THEN
    CREATE ROLE test_authenticated NOLOGIN NOINHERIT;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'test_cms_internal') THEN
    CREATE ROLE test_cms_internal NOLOGIN NOINHERIT;
  END IF;
END $$;

GRANT USAGE ON SCHEMA cms TO test_cms_internal;
GRANT USAGE ON SCHEMA auth_helpers TO test_cms_internal;
GRANT SELECT ON public.admin_profiles TO test_cms_internal;
-- Column-level UPDATE: only status and updated_at
GRANT UPDATE (status, updated_at) ON public.enquiries TO test_cms_internal;
GRANT SELECT ON public.enquiries TO test_cms_internal;
GRANT INSERT ON public.audit_log TO test_cms_internal;

-- auth_helpers.get_cms_role() (needed by update_enquiry_status)
CREATE OR REPLACE FUNCTION auth_helpers.get_cms_role()
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, auth_helpers
AS $$
DECLARE v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM public.admin_profiles
    WHERE id = auth.uid() AND is_active = TRUE;
  RETURN v_role;
END;
$$;

REVOKE ALL ON FUNCTION auth_helpers.get_cms_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_helpers.get_cms_role() TO test_cms_internal;
GRANT EXECUTE ON FUNCTION auth_helpers.get_cms_role() TO test_authenticated;

-- ── cms.update_enquiry_status() — Phase 1.5 corrected ────────────────────────
CREATE OR REPLACE FUNCTION cms.update_enquiry_status(
  p_enquiry_id UUID,
  p_new_status TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, cms, auth_helpers
AS $$
DECLARE
  v_role       TEXT;
  v_actor_id   UUID;
  v_valid_status cms.enquiry_status;
BEGIN
  -- ── Step 1: Get caller identity ───────────────────────────────────────────
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: must call with authenticated JWT'
      USING ERRCODE = 'P0005';
  END IF;

  -- ── Step 2: Get role (NULL = inactive or unknown) ─────────────────────────
  v_role := auth_helpers.get_cms_role();
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: no active admin profile found'
      USING ERRCODE = 'P0005';
  END IF;

  -- ── Step 3: PHASE 1.5 FIX — Explicit role check ───────────────────────────
  -- Phase 1.4 finding: get_cms_role() returns 'viewer' (not NULL) for active
  -- viewers. The previous NULL check alone did not block them.
  -- Fix: explicitly deny any role not in the allowed set.
  IF v_role NOT IN ('super_admin', 'editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % cannot update enquiry status', v_role
      USING ERRCODE = 'P0010';
  END IF;

  -- ── Step 4: Validate the new status value against the enum ────────────────
  BEGIN
    v_valid_status := p_new_status::cms.enquiry_status;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'INVALID_STATUS: % is not a valid enquiry status', p_new_status
      USING ERRCODE = 'P0011';
  END;

  -- ── Step 5: Verify enquiry exists ─────────────────────────────────────────
  IF NOT EXISTS (SELECT 1 FROM public.enquiries WHERE id = p_enquiry_id) THEN
    RAISE EXCEPTION 'NOT_FOUND: enquiry % does not exist', p_enquiry_id
      USING ERRCODE = 'P0008';
  END IF;

  -- ── Step 6: Update only status and updated_at (column-level restriction) ──
  UPDATE public.enquiries
     SET status = v_valid_status,
         updated_at = now()
   WHERE id = p_enquiry_id;

  -- ── Step 7: Write audit log ────────────────────────────────────────────────
  INSERT INTO public.audit_log (actor_id, action, metadata, created_at)
    VALUES (
      v_actor_id,
      'enquiry.status_update',
      jsonb_build_object(
        'enquiry_id', p_enquiry_id,
        'new_status', p_new_status,
        'actor_role', v_role
      ),
      now()
    );

  RETURN jsonb_build_object('enquiry_id', p_enquiry_id, 'new_status', p_new_status);
END;
$$;

REVOKE ALL ON FUNCTION cms.update_enquiry_status(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cms.update_enquiry_status(UUID, TEXT) TO test_authenticated;
-- In production: GRANT EXECUTE TO authenticated;

-- Revoke direct table UPDATE from authenticated role
-- (function is the only update path)
REVOKE UPDATE ON public.enquiries FROM test_authenticated;
REVOKE DELETE ON public.enquiries FROM test_authenticated;
REVOKE INSERT ON public.audit_log FROM test_authenticated;

\echo 'corrected-enquiry-function.sql: Setup complete.'
\echo 'Run enquiry-authorization-tests.sql to verify.'
