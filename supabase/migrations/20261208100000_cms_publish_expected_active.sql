-- Replace the publishing RPC signatures so every caller must supply the active snapshot it observed.
-- A NULL expectation means there was no active snapshot. Compare under lock 42 before any writes.
-- The old signatures are removed so no caller can bypass the check.

DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS expected-active migration as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

DROP FUNCTION cms.publish_snapshot(uuid, text, text, bigint, integer, text, jsonb, jsonb);

CREATE FUNCTION cms.publish_snapshot(
  p_actor_id            uuid,
  p_expected_active_snapshot_id uuid,
  p_snapshot_key        text,
  p_snapshot_hash       text,
  p_snapshot_size_bytes bigint,
  p_schema_version      integer,
  p_change_summary      text,
  p_audit_diff          jsonb,
  p_promoted_drafts     jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, cms
AS $$
DECLARE
  v_actor_role    text;
  v_lock_acquired boolean;
  v_new_id        uuid;
  v_superseded_id uuid;
  v_promote_info  jsonb := '{"promoted":0}'::jsonb;
BEGIN
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: p_actor_id must not be NULL' USING ERRCODE = 'P0005';
  END IF;

  SELECT p.role INTO v_actor_role
    FROM public.admin_profiles AS p
    WHERE p.id = p_actor_id
      AND p.is_active = true
    FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN: actor % is not an active admin', p_actor_id USING ERRCODE = 'P0006';
  END IF;

  IF v_actor_role NOT IN ('super_admin', 'editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % is not authorised to publish (required: super_admin or editor)',
      v_actor_role USING ERRCODE = 'P0007';
  END IF;

  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish or rollback is already in progress' USING ERRCODE = 'P0001';
  END IF;

  SELECT id INTO v_superseded_id
    FROM public.snapshot_versions
    WHERE status = 'active'
    FOR UPDATE;

  IF v_superseded_id IS DISTINCT FROM p_expected_active_snapshot_id THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: active snapshot changed' USING ERRCODE = 'P0001';
  END IF;

  IF p_promoted_drafts IS NOT NULL AND jsonb_typeof(p_promoted_drafts) = 'array' AND jsonb_array_length(p_promoted_drafts) > 0 THEN
    v_promote_info := cms_private.promote_drafts(p_actor_id, p_promoted_drafts);
  END IF;

  UPDATE public.snapshot_versions
    SET status         = 'superseded',
        deactivated_at = now()
    WHERE id = v_superseded_id;

  INSERT INTO public.snapshot_versions (
    snapshot_key, snapshot_hash, schema_version, status,
    published_by, change_summary, published_at, activated_at,
    cache_artifact_written
  ) VALUES (
    p_snapshot_key, p_snapshot_hash, p_schema_version, 'active',
    p_actor_id, coalesce(p_change_summary, ''), now(), now(), false
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.cms_publish_audit (
    actor_id, action, snapshot_id, previous_snapshot_id,
    change_summary, actor_role, audit_diff
  ) VALUES (
    p_actor_id, 'publish', v_new_id, v_superseded_id,
    coalesce(p_change_summary, ''), v_actor_role,
    coalesce(p_audit_diff, '{}'::jsonb) || jsonb_build_object('promotion', v_promote_info)
  );

  RETURN jsonb_build_object(
    'new_snapshot_id', v_new_id,
    'superseded_id',   v_superseded_id,
    'promoted',        coalesce((v_promote_info ->> 'promoted')::integer, 0)
  );
END;
$$;

ALTER FUNCTION cms.publish_snapshot(uuid, uuid, text, text, bigint, integer, text, jsonb, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION cms.publish_snapshot(uuid, uuid, text, text, bigint, integer, text, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION cms.publish_snapshot(uuid, uuid, text, text, bigint, integer, text, jsonb, jsonb) TO service_role;

DROP FUNCTION cms.rollback_snapshot(uuid, uuid, text);

CREATE FUNCTION cms.rollback_snapshot(
  p_actor_id           uuid,
  p_expected_active_snapshot_id uuid,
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

  SELECT id INTO v_current_active_id
    FROM public.snapshot_versions
    WHERE status = 'active'
    FOR UPDATE;

  IF v_current_active_id IS DISTINCT FROM p_expected_active_snapshot_id THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: active snapshot changed' USING ERRCODE = 'P0001';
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

ALTER FUNCTION cms.rollback_snapshot(uuid, uuid, uuid, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION cms.rollback_snapshot(uuid, uuid, uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION cms.rollback_snapshot(uuid, uuid, uuid, text) TO service_role;

DROP FUNCTION cms.unpublish_snapshot(uuid, text);

CREATE FUNCTION cms.unpublish_snapshot(
  p_actor_id       uuid,
  p_expected_active_snapshot_id uuid,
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

  IF v_current_active_id IS DISTINCT FROM p_expected_active_snapshot_id THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: active snapshot changed' USING ERRCODE = 'P0001';
  END IF;

  IF v_current_active_id IS NULL THEN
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

ALTER FUNCTION cms.unpublish_snapshot(uuid, uuid, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION cms.unpublish_snapshot(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION cms.unpublish_snapshot(uuid, uuid, text) TO service_role;
