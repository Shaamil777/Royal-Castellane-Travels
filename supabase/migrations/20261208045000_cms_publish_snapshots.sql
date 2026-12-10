-- Publishing snapshot tables and RPCs for the CMS.
-- Migration runner owns the transaction; do NOT add BEGIN/COMMIT here.
-- Apply after 20261205000000_cms_content_foundation.sql as the trusted project owner.

DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS publish snapshots migration as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- ── A. snapshot_status enum ────────────────────────────────────────────────

CREATE TYPE public.snapshot_status AS ENUM (
  'in_progress',
  'active',
  'superseded',
  'failed',
  'rolled_back'
);

-- ── B. snapshot_versions table ────────────────────────────────────────────

CREATE TABLE public.snapshot_versions (
  id                     uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_key           text        NOT NULL UNIQUE,
  snapshot_hash          text        NOT NULL,
  schema_version         integer     NOT NULL DEFAULT 1 CHECK (schema_version > 0),
  status                 public.snapshot_status NOT NULL DEFAULT 'in_progress',
  published_by           uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  change_summary         text        NOT NULL DEFAULT '',
  published_at           timestamptz NOT NULL DEFAULT now(),
  activated_at           timestamptz,
  deactivated_at         timestamptz,
  cache_artifact_written boolean     NOT NULL DEFAULT false,
  created_at             timestamptz NOT NULL DEFAULT now()
);

-- ── C. Partial unique index enforcing at-most-one active snapshot ─────────

CREATE UNIQUE INDEX idx_snapshot_versions_one_active
  ON public.snapshot_versions (status)
  WHERE status = 'active';

CREATE INDEX idx_snapshot_versions_status
  ON public.snapshot_versions (status, published_at DESC);

-- ── F. cms_publish_audit table ────────────────────────────────────────────
-- Separate from admin_permission_audit; records publish and rollback events.

CREATE TABLE public.cms_publish_audit (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id             uuid        NOT NULL,
  action               text        NOT NULL CHECK (action IN ('publish', 'rollback')),
  snapshot_id          uuid        NOT NULL REFERENCES public.snapshot_versions(id),
  previous_snapshot_id uuid        REFERENCES public.snapshot_versions(id),
  change_summary       text        NOT NULL DEFAULT '',
  actor_role           text        NOT NULL,
  audit_diff           jsonb,
  created_at           timestamptz NOT NULL DEFAULT now()
);

-- ── cms schema ────────────────────────────────────────────────────────────
-- Create only if it does not already exist (idempotent guard).

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cms') THEN
    CREATE SCHEMA cms;
  END IF;
END;
$$;

ALTER SCHEMA cms OWNER TO postgres;

-- ── cms_internal role (Phase 1.3 Issue E) ────────────────────────────────
-- BYPASSRLS is required so that SECURITY DEFINER functions owned by this role
-- can query public.admin_profiles without being blocked by RLS policies.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cms_internal') THEN
    CREATE ROLE cms_internal NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
END;
$$;

-- ── D. cms.publish_snapshot() RPC ─────────────────────────────────────────
--
-- Design: service-role path — caller supplies p_actor_id; the DB re-verifies
-- it against admin_profiles with SELECT ... FOR SHARE (prevents concurrent
-- deactivation from racing the authorization window).
--
-- Transaction order (critical — UPDATE before INSERT per Phase 1.3 Issue A):
--   1. Lock actor profile FOR SHARE
--   2. Authorize actor (active + allowed role)
--   3. Acquire advisory lock (transaction-scoped — PgBouncer-safe)
--   4. UPDATE existing active row to 'superseded'
--   5. INSERT new 'active' row
--   6. INSERT cms_publish_audit entry
--   7. RETURN jsonb
--
-- SECURITY DEFINER search_path excludes public (Phase 1.3 Issue D).
-- All table references are schema-qualified throughout.

CREATE OR REPLACE FUNCTION cms.publish_snapshot(
  p_actor_id           uuid,
  p_snapshot_key       text,
  p_snapshot_hash      text,
  p_snapshot_size_bytes bigint,
  p_schema_version     integer,
  p_change_summary     text,
  p_audit_diff         jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
-- public excluded: authenticated users can CREATE objects in public (search-path injection risk).
-- cms included: needed for public.snapshot_status enum resolution within this schema.
-- pg_temp excluded: prevent session-local object shadowing.
SET search_path = pg_catalog, cms
AS $$
DECLARE
  v_actor_role    text;
  v_lock_acquired boolean;
  v_new_id        uuid;
  v_superseded_id uuid;
BEGIN
  -- Step 0: Reject NULL actor_id immediately (P0005)
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: p_actor_id must not be NULL'
      USING ERRCODE = 'P0005';
  END IF;

  -- Step 1: Lock actor profile FOR SHARE and verify active + allowed role.
  -- FOR SHARE prevents a concurrent deactivation from committing while this
  -- transaction is in-flight (the deactivation UPDATE would block until COMMIT).
  SELECT p.role INTO v_actor_role
    FROM public.admin_profiles AS p
    WHERE p.id = p_actor_id
      AND p.is_active = true
    FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN: actor % is not an active admin', p_actor_id
      USING ERRCODE = 'P0006';
  END IF;

  IF v_actor_role NOT IN ('super_admin', 'editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % is not authorised to publish (required: super_admin or editor)',
      v_actor_role
      USING ERRCODE = 'P0007';
  END IF;

  -- Step 2: Acquire transaction-scoped advisory lock (key 42).
  -- pg_try_advisory_xact_lock() is compatible with PgBouncer transaction mode
  -- because it is released automatically at transaction end (COMMIT or ROLLBACK).
  -- A second concurrent publish call will find the lock taken and get P0001.
  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish or rollback is already in progress'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 3: Deactivate the current active snapshot (UPDATE before INSERT).
  -- This runs BEFORE the INSERT so the partial unique index on status='active'
  -- is never violated. If no active snapshot exists (first publish), 0 rows
  -- are updated and v_superseded_id remains NULL — that is correct.
  UPDATE public.snapshot_versions
    SET status         = 'superseded',
        deactivated_at = now()
    WHERE status = 'active'
    RETURNING id INTO v_superseded_id;

  -- Step 4: Insert the new active snapshot row.
  INSERT INTO public.snapshot_versions (
    snapshot_key,
    snapshot_hash,
    schema_version,
    status,
    published_by,
    change_summary,
    published_at,
    activated_at,
    cache_artifact_written
  ) VALUES (
    p_snapshot_key,
    p_snapshot_hash,
    p_schema_version,
    'active',
    p_actor_id,
    coalesce(p_change_summary, ''),
    now(),
    now(),
    false
  )
  RETURNING id INTO v_new_id;

  -- Step 5: Write publish audit entry.
  INSERT INTO public.cms_publish_audit (
    actor_id,
    action,
    snapshot_id,
    previous_snapshot_id,
    change_summary,
    actor_role,
    audit_diff
  ) VALUES (
    p_actor_id,
    'publish',
    v_new_id,
    v_superseded_id,
    coalesce(p_change_summary, ''),
    v_actor_role,
    p_audit_diff
  );

  RETURN jsonb_build_object(
    'new_snapshot_id',  v_new_id,
    'superseded_id',    v_superseded_id
  );
END;
$$;

ALTER FUNCTION cms.publish_snapshot(uuid, text, text, bigint, integer, text, jsonb)
  OWNER TO postgres;

-- ── E. cms.rollback_snapshot() RPC ────────────────────────────────────────
--
-- CRITICAL (Phase 1.3 Issue A): rollback uses UPDATE, never INSERT.
-- The target row's snapshot_key already satisfies the UNIQUE constraint.
-- Inserting a new row with the same key would violate it (23505).
--
-- Transaction order:
--   1. Lock actor profile FOR SHARE
--   2. Authorize actor
--   3. Acquire advisory lock
--   4. SELECT target snapshot — fail P0008 if not found
--   5. Fail P0009 if target status not in ('superseded', 'rolled_back')
--   6. UPDATE current active row to 'rolled_back'
--   7. UPDATE target row: status='active', activated_at=now(), deactivated_at=NULL
--   8. INSERT cms_publish_audit entry
--   9. RETURN jsonb

CREATE OR REPLACE FUNCTION cms.rollback_snapshot(
  p_actor_id          uuid,
  p_target_snapshot_id uuid,
  p_change_summary    text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, cms
AS $$
DECLARE
  v_actor_role            text;
  v_lock_acquired         boolean;
  v_target_key            text;
  v_target_status         public.snapshot_status;
  v_current_active_id     uuid;
BEGIN
  -- Step 0: Reject NULL actor_id (P0005)
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: p_actor_id must not be NULL'
      USING ERRCODE = 'P0005';
  END IF;

  -- Step 1: Lock actor profile FOR SHARE and verify active + allowed role.
  SELECT p.role INTO v_actor_role
    FROM public.admin_profiles AS p
    WHERE p.id = p_actor_id
      AND p.is_active = true
    FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN: actor % is not an active admin', p_actor_id
      USING ERRCODE = 'P0006';
  END IF;

  IF v_actor_role NOT IN ('super_admin', 'editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % is not authorised to rollback (required: super_admin or editor)',
      v_actor_role
      USING ERRCODE = 'P0007';
  END IF;

  -- Step 2: Acquire the same transaction-scoped advisory lock as publish_snapshot.
  -- Serialises simultaneous publish + rollback attempts.
  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish or rollback is already in progress'
      USING ERRCODE = 'P0001';
  END IF;

  -- Step 3: Validate target row existence.
  SELECT snapshot_key, status
    INTO v_target_key, v_target_status
    FROM public.snapshot_versions
    WHERE id = p_target_snapshot_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: snapshot % does not exist', p_target_snapshot_id
      USING ERRCODE = 'P0008';
  END IF;

  -- Step 4: Target must be superseded or rolled_back — not active, in_progress, or failed.
  IF v_target_status NOT IN ('superseded', 'rolled_back') THEN
    RAISE EXCEPTION 'INVALID_TARGET: snapshot % has status %, expected superseded or rolled_back',
      p_target_snapshot_id, v_target_status
      USING ERRCODE = 'P0009';
  END IF;

  -- Step 5: Record and deactivate the current active snapshot (if any).
  SELECT id INTO v_current_active_id
    FROM public.snapshot_versions
    WHERE status = 'active';

  IF v_current_active_id IS NOT NULL THEN
    UPDATE public.snapshot_versions
      SET status         = 'rolled_back',
          deactivated_at = now()
      WHERE id = v_current_active_id;
  END IF;

  -- Step 6: Reactivate the target row using UPDATE (not INSERT).
  -- The existing snapshot_key is preserved; no UNIQUE violation is possible.
  -- published_by and published_at are intentionally left unchanged — they record
  -- the original author, not the rollback actor.
  UPDATE public.snapshot_versions
    SET status         = 'active',
        activated_at   = now(),
        deactivated_at = NULL
    WHERE id = p_target_snapshot_id;

  -- Step 7: Write rollback audit entry.
  INSERT INTO public.cms_publish_audit (
    actor_id,
    action,
    snapshot_id,
    previous_snapshot_id,
    change_summary,
    actor_role,
    audit_diff
  ) VALUES (
    p_actor_id,
    'rollback',
    p_target_snapshot_id,
    v_current_active_id,
    coalesce(p_change_summary, ''),
    v_actor_role,
    NULL
  );

  RETURN jsonb_build_object(
    'restored_snapshot_id', p_target_snapshot_id,
    'replaced_snapshot_id', v_current_active_id
  );
END;
$$;

ALTER FUNCTION cms.rollback_snapshot(uuid, uuid, text)
  OWNER TO postgres;

-- ── G. RLS policies ───────────────────────────────────────────────────────

-- snapshot_versions: authenticated users may SELECT active snapshots (public read).
ALTER TABLE public.snapshot_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY snapshot_versions_read_active
  ON public.snapshot_versions
  FOR SELECT
  TO authenticated
  USING (status = 'active');

-- cms_publish_audit: no access for authenticated or anon.
-- Service-role reads bypass RLS by default; no policy needed for that path.
ALTER TABLE public.cms_publish_audit ENABLE ROW LEVEL SECURITY;

-- ── G. Grants and revocations ─────────────────────────────────────────────

-- cms schema: revoke from PUBLIC, anon, authenticated; grant USAGE to service_role only.
REVOKE ALL ON SCHEMA cms FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA cms TO service_role;

-- snapshot_versions: grant service_role full table access (bypasses RLS anyway,
-- but explicit grants ensure the role can operate on the table).
-- No INSERT/UPDATE/DELETE for authenticated or anon.
REVOKE ALL ON TABLE public.snapshot_versions
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.snapshot_versions TO authenticated;
GRANT ALL ON TABLE public.snapshot_versions TO service_role;

-- cms_publish_audit: no SELECT/INSERT/UPDATE/DELETE for authenticated or anon.
REVOKE ALL ON TABLE public.cms_publish_audit
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.cms_publish_audit TO service_role;

-- RPCs: grant EXECUTE to service_role only; revoke from PUBLIC, anon, authenticated.
REVOKE ALL ON FUNCTION
  cms.publish_snapshot(uuid, text, text, bigint, integer, text, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  cms.publish_snapshot(uuid, text, text, bigint, integer, text, jsonb)
  TO service_role;

REVOKE ALL ON FUNCTION
  cms.rollback_snapshot(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  cms.rollback_snapshot(uuid, uuid, text)
  TO service_role;

-- cms_internal role table privileges (Phase 1.3 Issue E).
-- BYPASSRLS bypasses row-level security policies only; it does not grant
-- table-level privileges. These explicit GRANTs are required so that
-- SECURITY DEFINER functions owned by cms_internal can execute DML.
GRANT USAGE ON SCHEMA cms TO cms_internal;
GRANT SELECT, INSERT, UPDATE ON public.snapshot_versions TO cms_internal;
GRANT INSERT ON public.cms_publish_audit TO cms_internal;
GRANT SELECT ON public.admin_profiles TO cms_internal;
