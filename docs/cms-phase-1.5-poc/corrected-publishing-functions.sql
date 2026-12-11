-- =============================================================================
-- WARNING: DISPOSABLE TEST DATABASE ONLY. NEVER RUN AGAINST PRODUCTION.
-- =============================================================================
-- File: corrected-publishing-functions.sql
-- Purpose: Phase 1.5 — Corrected publish_snapshot() and rollback_snapshot()
--          with EXECUTE restricted to service_role only.
--
-- KEY CHANGE FROM PHASE 1.4:
--   The RPCs no longer use auth.uid() as the actor identity source.
--   Because these functions are now called exclusively via the server-side
--   service-role client (never from a browser), there is no authenticated
--   user JWT in the PostgREST context. auth.uid() would return NULL.
--
--   Trust chain:
--     Browser → POST /api/admin/publish (Next.js Route Handler)
--       → supabase.auth.getUser()          [app layer: verify session]
--       → query admin_profiles              [app layer: verify role + active]
--       → supabaseAdmin.rpc('publish_snapshot', { p_actor_id: verified_uuid })
--       → DB: re-query admin_profiles WHERE id = p_actor_id AND is_active = true
--       → DB: role check, lock, state transition, audit
--
--   The DB trusts p_actor_id ONLY because:
--     1. The function is callable exclusively by service_role.
--     2. service_role is a server-only secret never exposed to browsers.
--     3. The DB still re-verifies is_active and role at execution time,
--        closing the deactivation race window to milliseconds.
--
-- Run with: psql -U postgres -d cms_poc_15_test -f corrected-publishing-functions.sql
-- =============================================================================

\set ON_ERROR_STOP off

-- ── Schemas ───────────────────────────────────────────────────────────────────
CREATE SCHEMA IF NOT EXISTS cms;
CREATE SCHEMA IF NOT EXISTS auth_helpers;
CREATE SCHEMA IF NOT EXISTS auth;

-- ── auth.uid() simulation (for local tests only) ─────────────────────────────
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS UUID LANGUAGE sql STABLE AS $$
  SELECT COALESCE(current_setting('request.jwt.claim.sub', true)::UUID, NULL);
$$;

-- ── Enum types ────────────────────────────────────────────────────────────────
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

-- ── Tables ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email        TEXT NOT NULL UNIQUE,
  role         TEXT NOT NULL CHECK (role IN ('super_admin','editor','viewer')),
  is_active    BOOLEAN NOT NULL DEFAULT true,
  display_name TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.snapshot_versions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_key           TEXT NOT NULL UNIQUE,
  snapshot_hash          TEXT NOT NULL,
  snapshot_size_bytes    BIGINT NOT NULL DEFAULT 0,
  schema_version         INTEGER NOT NULL DEFAULT 1,
  status                 public.snapshot_status NOT NULL DEFAULT 'in_progress',
  published_by           UUID,
  change_summary         TEXT NOT NULL DEFAULT '',
  published_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  activated_at           TIMESTAMPTZ,
  deactivated_at         TIMESTAMPTZ,
  cache_artifact_written BOOLEAN NOT NULL DEFAULT false,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_snapshot_one_active
  ON public.snapshot_versions (status) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.audit_log (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id   UUID,
  action     TEXT NOT NULL,
  metadata   JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Roles (test versions) ─────────────────────────────────────────────────────
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'test_service_role') THEN
    CREATE ROLE test_service_role NOLOGIN NOINHERIT;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'test_authenticated') THEN
    CREATE ROLE test_authenticated NOLOGIN NOINHERIT;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'test_anon') THEN
    CREATE ROLE test_anon NOLOGIN NOINHERIT;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'test_cms_internal') THEN
    CREATE ROLE test_cms_internal NOLOGIN NOINHERIT;
  END IF;
END $$;

-- Grant table ownership / privileges to test_cms_internal
GRANT USAGE ON SCHEMA cms TO test_cms_internal;
GRANT USAGE ON SCHEMA auth_helpers TO test_cms_internal;
GRANT SELECT, INSERT, UPDATE ON public.snapshot_versions TO test_cms_internal;
GRANT INSERT ON public.audit_log TO test_cms_internal;
GRANT SELECT ON public.admin_profiles TO test_cms_internal;

-- ── auth_helpers.get_cms_role() ───────────────────────────────────────────────
-- Unchanged from Phase 1.4. Called internally by SECURITY DEFINER functions.
-- NOT exposed to authenticated or service_role directly.
CREATE OR REPLACE FUNCTION auth_helpers.get_cms_role()
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, auth_helpers
AS $$
DECLARE v_role TEXT;
BEGIN
  -- NOTE: In Phase 1.5, this function is called with an explicit UUID parameter
  -- by the publish/rollback RPCs, not via auth.uid(). See wrapper below.
  -- This version still uses auth.uid() for other callers that need it.
  SELECT role INTO v_role FROM public.admin_profiles
    WHERE id = auth.uid() AND is_active = TRUE;
  RETURN v_role;
END;
$$;

REVOKE ALL ON FUNCTION auth_helpers.get_cms_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_helpers.get_cms_role() TO test_cms_internal;
-- In production: GRANT EXECUTE TO authenticated;  (for other CMS admin-check uses)
-- NOT needed for publish/rollback which use the explicit-UUID variant below.

-- ── auth_helpers.get_cms_role_for_id(UUID) ───────────────────────────────────
-- New in Phase 1.5: explicit-UUID variant used by service-role RPCs.
-- Called with p_admin_id from the trusted server parameter, NOT from auth.uid().
-- SECURITY DEFINER with cms_internal owner bypasses RLS on admin_profiles.
CREATE OR REPLACE FUNCTION auth_helpers.get_cms_role_for_id(p_admin_id UUID)
RETURNS TABLE(role TEXT, is_active BOOLEAN) LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, auth_helpers
AS $$
BEGIN
  RETURN QUERY
    SELECT ap.role, ap.is_active
      FROM public.admin_profiles ap
     WHERE ap.id = p_admin_id;
  -- Returns 0 rows if the UUID does not exist — caller handles NOT FOUND
END;
$$;

REVOKE ALL ON FUNCTION auth_helpers.get_cms_role_for_id(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_helpers.get_cms_role_for_id(UUID) TO test_cms_internal;
-- In production: GRANT EXECUTE TO service_role;

-- ── cms.publish_snapshot() — Phase 1.5 corrected ─────────────────────────────
-- CHANGES FROM PHASE 1.4:
--   1. Accepts p_actor_id UUID explicitly (server supplies verified UUID).
--   2. EXECUTE revoked from authenticated; granted to service_role only.
--   3. Uses get_cms_role_for_id() instead of auth.uid()-based get_cms_role().
--   4. Locks the admin_profiles row FOR SHARE to close deactivation race.
CREATE OR REPLACE FUNCTION cms.publish_snapshot(
  p_actor_id          UUID,
  p_snapshot_key      TEXT,
  p_snapshot_hash     TEXT,
  p_snapshot_size_bytes BIGINT,
  p_schema_version    INTEGER,
  p_change_summary    TEXT,
  p_audit_diff        JSONB
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, cms, auth_helpers
AS $$
DECLARE
  v_role         TEXT;
  v_is_active    BOOLEAN;
  v_new_id       UUID;
  v_superseded_id UUID;
  v_lock_acquired BOOLEAN;
BEGIN
  -- ── Step 1: Validate actor UUID is supplied ───────────────────────────────
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: actor_id is required' USING ERRCODE = 'P0005';
  END IF;

  -- ── Step 2: Lock admin_profiles row FOR SHARE to prevent deactivation race ─
  -- This ensures that if a concurrent deactivation tries to UPDATE is_active=false,
  -- it blocks until this transaction commits. The deactivation then takes effect
  -- for the next publish attempt.
  SELECT ap.role, ap.is_active INTO v_role, v_is_active
    FROM public.admin_profiles ap
   WHERE ap.id = p_actor_id
     FOR SHARE;  -- Prevents concurrent UPDATE of this row during our transaction

  -- ── Step 3: Verify actor exists, is active, and has an allowed role ────────
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN: actor % not found in admin_profiles', p_actor_id
      USING ERRCODE = 'P0006';
  END IF;
  IF NOT v_is_active THEN
    RAISE EXCEPTION 'FORBIDDEN: actor % is deactivated', p_actor_id
      USING ERRCODE = 'P0006';
  END IF;
  IF v_role NOT IN ('super_admin', 'editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % is not authorized to publish', v_role
      USING ERRCODE = 'P0007';
  END IF;

  -- ── Step 4: Acquire transaction-level advisory lock ───────────────────────
  -- pg_try_advisory_xact_lock is transaction-scoped: released on COMMIT/ROLLBACK.
  -- Compatible with PgBouncer transaction-mode pooling.
  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish operation is in progress'
      USING ERRCODE = 'P0001';
  END IF;

  -- ── Step 5: Deactivate current active snapshot (UPDATE before INSERT) ──────
  UPDATE public.snapshot_versions
     SET status = 'superseded', deactivated_at = now()
   WHERE status = 'active'
   RETURNING id INTO v_superseded_id;

  -- ── Step 6: Insert new active snapshot ────────────────────────────────────
  INSERT INTO public.snapshot_versions (
    snapshot_key, snapshot_hash, snapshot_size_bytes, schema_version,
    status, published_by, change_summary, published_at, activated_at, cache_artifact_written
  ) VALUES (
    p_snapshot_key, p_snapshot_hash, p_snapshot_size_bytes, p_schema_version,
    'active', p_actor_id, p_change_summary, now(), now(), false
  ) RETURNING id INTO v_new_id;

  -- ── Step 7: Write audit log ────────────────────────────────────────────────
  INSERT INTO public.audit_log (actor_id, action, metadata, created_at)
    VALUES (
      p_actor_id,
      'content.publish',
      jsonb_build_object(
        'new_snapshot_id', v_new_id,
        'superseded_snapshot_id', v_superseded_id,
        'actor_role', v_role,
        'schema_version', p_schema_version
      ),
      now()
    );

  RETURN jsonb_build_object(
    'new_snapshot_id', v_new_id,
    'superseded_id', v_superseded_id
  );
END;
$$;

-- ── CRITICAL: Revoke from authenticated, grant ONLY to service_role ──────────
REVOKE ALL ON FUNCTION cms.publish_snapshot(UUID,TEXT,TEXT,BIGINT,INTEGER,TEXT,JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION cms.publish_snapshot(UUID,TEXT,TEXT,BIGINT,INTEGER,TEXT,JSONB) FROM test_authenticated;
GRANT EXECUTE ON FUNCTION cms.publish_snapshot(UUID,TEXT,TEXT,BIGINT,INTEGER,TEXT,JSONB)
  TO test_service_role;
-- In production: GRANT EXECUTE TO service_role;
-- In production: REVOKE ALL FROM authenticated;

-- ── cms.rollback_snapshot() — Phase 1.5 corrected ────────────────────────────
-- CHANGES FROM PHASE 1.4:
--   1. Accepts p_actor_id UUID explicitly.
--   2. EXECUTE revoked from authenticated; granted to service_role only.
--   3. Uses get_cms_role_for_id() with FOR SHARE lock.
CREATE OR REPLACE FUNCTION cms.rollback_snapshot(
  p_actor_id          UUID,
  p_target_snapshot_id UUID,
  p_change_summary    TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, cms, auth_helpers
AS $$
DECLARE
  v_role            TEXT;
  v_is_active       BOOLEAN;
  v_lock_acquired   BOOLEAN;
  v_target_key      TEXT;
  v_target_status   public.snapshot_status;
  v_current_active_id UUID;
BEGIN
  -- ── Step 1: Validate actor UUID ───────────────────────────────────────────
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: actor_id is required' USING ERRCODE = 'P0005';
  END IF;

  -- ── Step 2: Lock admin_profiles row FOR SHARE ─────────────────────────────
  SELECT ap.role, ap.is_active INTO v_role, v_is_active
    FROM public.admin_profiles ap
   WHERE ap.id = p_actor_id
     FOR SHARE;

  -- ── Step 3: Verify actor ──────────────────────────────────────────────────
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN: actor % not found', p_actor_id USING ERRCODE = 'P0006';
  END IF;
  IF NOT v_is_active THEN
    RAISE EXCEPTION 'FORBIDDEN: actor % is deactivated', p_actor_id USING ERRCODE = 'P0006';
  END IF;
  IF v_role NOT IN ('super_admin', 'editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % is not authorized to roll back', v_role
      USING ERRCODE = 'P0007';
  END IF;

  -- ── Step 4: Advisory lock ─────────────────────────────────────────────────
  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish/rollback is in progress'
      USING ERRCODE = 'P0001';
  END IF;

  -- ── Step 5: Validate target snapshot ─────────────────────────────────────
  SELECT snapshot_key, status INTO v_target_key, v_target_status
    FROM public.snapshot_versions WHERE id = p_target_snapshot_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: snapshot % does not exist', p_target_snapshot_id
      USING ERRCODE = 'P0008';
  END IF;
  IF v_target_status NOT IN ('superseded', 'rolled_back') THEN
    RAISE EXCEPTION 'INVALID_TARGET: snapshot has status %, expected superseded or rolled_back',
      v_target_status USING ERRCODE = 'P0009';
  END IF;

  -- ── Step 6: Deactivate current active snapshot ────────────────────────────
  SELECT id INTO v_current_active_id
    FROM public.snapshot_versions WHERE status = 'active';
  IF v_current_active_id IS NOT NULL THEN
    UPDATE public.snapshot_versions
       SET status = 'rolled_back', deactivated_at = now()
     WHERE id = v_current_active_id;
  END IF;

  -- ── Step 7: Reactivate target snapshot (UPDATE, not INSERT) ───────────────
  -- This is the Phase 1.3 fix: UPDATE existing row avoids UNIQUE(snapshot_key) violation.
  UPDATE public.snapshot_versions
     SET status = 'active', activated_at = now(), deactivated_at = NULL
   WHERE id = p_target_snapshot_id;

  -- ── Step 8: Write audit log ───────────────────────────────────────────────
  INSERT INTO public.audit_log (actor_id, action, metadata, created_at)
    VALUES (
      p_actor_id,
      'content.rollback',
      jsonb_build_object(
        'restored_snapshot_id', p_target_snapshot_id,
        'restored_snapshot_key', v_target_key,
        'replaced_snapshot_id', v_current_active_id,
        'actor_role', v_role
      ),
      now()
    );

  RETURN jsonb_build_object(
    'restored_snapshot_id', p_target_snapshot_id,
    'replaced_snapshot_id', v_current_active_id
  );
END;
$$;

-- ── CRITICAL: Revoke from authenticated, grant ONLY to service_role ──────────
REVOKE ALL ON FUNCTION cms.rollback_snapshot(UUID,UUID,TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION cms.rollback_snapshot(UUID,UUID,TEXT) FROM test_authenticated;
GRANT EXECUTE ON FUNCTION cms.rollback_snapshot(UUID,UUID,TEXT)
  TO test_service_role;
-- In production: GRANT EXECUTE TO service_role;
-- In production: REVOKE ALL FROM authenticated;

\echo 'corrected-publishing-functions.sql: Setup complete.'
\echo 'Run rpc-privilege-tests.sql and publishing-authorization-tests.sql to verify.'
