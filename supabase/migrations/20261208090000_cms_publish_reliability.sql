-- Forward-only publishing reliability migration:
-- 1. Adds 'unpublished' to public.snapshot_status enum.
-- 2. Allows 'unpublish' action in public.cms_publish_audit.
-- 3. Adds cms.unpublish_snapshot(uuid, text) RPC (serialized via advisory lock 42).
-- 4. Updates cms.rollback_snapshot(uuid, uuid, text) to also allow restoring 'unpublished' snapshots.
--
-- Dependencies:
--   Apply AFTER 20261208045000_cms_publish_snapshots.sql (M11)
--   and 20261208050000_cms_publish_draft_promotion.sql (M17).

DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS publish reliability migration as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

ALTER TYPE public.snapshot_status ADD VALUE IF NOT EXISTS 'unpublished';

ALTER TABLE public.cms_publish_audit
  DROP CONSTRAINT IF EXISTS cms_publish_audit_action_check;

ALTER TABLE public.cms_publish_audit
  ADD CONSTRAINT cms_publish_audit_action_check
  CHECK (action IN ('publish', 'rollback', 'unpublish'));

CREATE OR REPLACE FUNCTION cms.unpublish_snapshot(
  p_actor_id       uuid,
  p_change_summary text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, cms
AS $$
DECLARE
  v_actor_role        text;
  v_lock_acquired     boolean;
  v_current_active_id uuid;
  v_snapshot_key      text;
BEGIN
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: p_actor_id must not be NULL'
      USING ERRCODE = 'P0005';
  END IF;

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
    RAISE EXCEPTION 'FORBIDDEN: role % is not authorised to unpublish (required: super_admin or editor)',
      v_actor_role
      USING ERRCODE = 'P0007';
  END IF;

  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish, rollback, or unpublish is already in progress'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT id, snapshot_key
    INTO v_current_active_id, v_snapshot_key
    FROM public.snapshot_versions
    WHERE status = 'active'
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: no active snapshot to unpublish'
      USING ERRCODE = 'P0008';
  END IF;

  UPDATE public.snapshot_versions
    SET status                 = 'unpublished',
        deactivated_at         = now(),
        cache_artifact_written = false
    WHERE id = v_current_active_id;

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
    'unpublish',
    v_current_active_id,
    v_current_active_id,
    coalesce(p_change_summary, ''),
    v_actor_role,
    NULL
  );

  RETURN jsonb_build_object(
    'unpublished_snapshot_id', v_current_active_id,
    'snapshot_key',            v_snapshot_key
  );
END;
$$;

ALTER FUNCTION cms.unpublish_snapshot(uuid, text)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION cms.unpublish_snapshot(uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION cms.unpublish_snapshot(uuid, text)
  TO service_role;

CREATE OR REPLACE FUNCTION cms.rollback_snapshot(
  p_actor_id           uuid,
  p_target_snapshot_id uuid,
  p_change_summary     text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, cms
AS $$
DECLARE
  v_actor_role        text;
  v_lock_acquired     boolean;
  v_target_key        text;
  v_target_status     public.snapshot_status;
  v_current_active_id uuid;
BEGIN
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: p_actor_id must not be NULL'
      USING ERRCODE = 'P0005';
  END IF;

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

  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish, rollback, or unpublish is already in progress'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT snapshot_key, status
    INTO v_target_key, v_target_status
    FROM public.snapshot_versions
    WHERE id = p_target_snapshot_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: snapshot % does not exist', p_target_snapshot_id
      USING ERRCODE = 'P0008';
  END IF;

  IF v_target_status NOT IN ('superseded', 'rolled_back', 'unpublished') THEN
    RAISE EXCEPTION 'INVALID_TARGET: snapshot % has status %, expected superseded, rolled_back, or unpublished',
      p_target_snapshot_id, v_target_status
      USING ERRCODE = 'P0009';
  END IF;

  SELECT id INTO v_current_active_id
    FROM public.snapshot_versions
    WHERE status = 'active';

  IF v_current_active_id IS NOT NULL THEN
    UPDATE public.snapshot_versions
      SET status         = 'rolled_back',
          deactivated_at = now()
      WHERE id = v_current_active_id;
  END IF;

  UPDATE public.snapshot_versions
    SET status         = 'active',
        activated_at   = now(),
        deactivated_at = NULL
    WHERE id = p_target_snapshot_id;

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
