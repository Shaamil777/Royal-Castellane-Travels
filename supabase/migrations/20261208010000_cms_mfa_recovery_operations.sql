-- Apply after 20261208000000_cms_mfa_security.sql as postgres.
-- Adds durable, user-bound, resumable MFA recovery operations so factor deletion
-- and global session revocation can be safely retried without re-consuming a code.

DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS MFA recovery operations migration as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE TABLE cms_private.mfa_recovery_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.admin_profiles(id) ON DELETE CASCADE,
  operation_secret_hash text NOT NULL CHECK (operation_secret_hash ~ '^[a-f0-9]{64}$'),
  factors_reset_at timestamptz NULL,
  sessions_revoked_at timestamptz NULL,
  completed_at timestamptz NULL,
  expires_at timestamptz NOT NULL DEFAULT (clock_timestamp() + interval '15 minutes'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX mfa_recovery_operations_user_idx
  ON cms_private.mfa_recovery_operations (user_id, expires_at DESC)
  WHERE completed_at IS NULL;

ALTER TABLE cms_private.mfa_recovery_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE cms_private.mfa_recovery_operations FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.cms_mfa_begin_recovery(
  p_user_id uuid,
  p_code_hash text,
  p_operation_secret_hash text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_code_id uuid;
  v_op_id uuid;
  v_expired_count integer;
BEGIN
  IF p_user_id IS NULL
     OR p_code_hash IS NULL OR p_code_hash !~ '^[a-f0-9]{64}$'
     OR p_operation_secret_hash IS NULL OR p_operation_secret_hash !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Invalid recovery request' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE id = p_user_id AND is_active AND role IN ('super_admin', 'editor')
  ) THEN
    INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
    VALUES (p_user_id, p_user_id, 'mfa_recovery_attempted', 'denied');
    RETURN jsonb_build_object('ok', false, 'reason', 'denied');
  END IF;

  -- Mark any expired incomplete operations for this user before starting a new one.
  WITH expired AS (
    DELETE FROM cms_private.mfa_recovery_operations
    WHERE user_id = p_user_id AND completed_at IS NULL AND expires_at <= clock_timestamp()
    RETURNING id
  )
  SELECT count(*) INTO v_expired_count FROM expired;

  IF v_expired_count > 0 THEN
    INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
    VALUES (p_user_id, p_user_id, 'mfa_recovery_expired', 'failed');
  END IF;

  SELECT id INTO v_code_id
  FROM cms_private.mfa_recovery_codes
  WHERE user_id = p_user_id AND code_hash = p_code_hash AND used_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
    VALUES (p_user_id, p_user_id, 'mfa_recovery_attempted', 'failed');
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid');
  END IF;

  UPDATE cms_private.mfa_recovery_codes
    SET used_at = clock_timestamp()
    WHERE id = v_code_id;

  INSERT INTO cms_private.mfa_recovery_operations (user_id, operation_secret_hash)
  VALUES (p_user_id, p_operation_secret_hash)
  RETURNING id INTO v_op_id;

  INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
  VALUES (p_user_id, p_user_id, 'mfa_recovery_initiated', 'success');

  RETURN jsonb_build_object('ok', true, 'operation_id', v_op_id);
END;
$$;

CREATE FUNCTION public.cms_mfa_get_recovery_operation(
  p_operation_id uuid,
  p_user_id uuid,
  p_operation_secret_hash text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_op cms_private.mfa_recovery_operations%ROWTYPE;
BEGIN
  IF p_operation_id IS NULL OR p_user_id IS NULL
     OR p_operation_secret_hash IS NULL OR p_operation_secret_hash !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Invalid recovery operation' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE id = p_user_id AND is_active AND role IN ('super_admin', 'editor')
  ) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'denied');
  END IF;

  SELECT * INTO v_op
  FROM cms_private.mfa_recovery_operations
  WHERE id = p_operation_id AND user_id = p_user_id AND operation_secret_hash = p_operation_secret_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
    VALUES (p_user_id, p_user_id, 'mfa_recovery_retried', 'denied');
    RETURN jsonb_build_object('ok', false, 'reason', 'missing');
  END IF;

  IF v_op.completed_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'completed');
  END IF;

  IF v_op.expires_at <= clock_timestamp() THEN
    DELETE FROM cms_private.mfa_recovery_operations WHERE id = v_op.id;
    INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
    VALUES (p_user_id, p_user_id, 'mfa_recovery_expired', 'failed');
    RETURN jsonb_build_object('ok', false, 'reason', 'expired');
  END IF;

  INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
  VALUES (p_user_id, p_user_id, 'mfa_recovery_retried', 'success');

  RETURN jsonb_build_object(
    'ok', true,
    'factors_reset', (v_op.factors_reset_at IS NOT NULL),
    'sessions_revoked', (v_op.sessions_revoked_at IS NOT NULL)
  );
END;
$$;

CREATE FUNCTION public.cms_mfa_advance_recovery(
  p_operation_id uuid,
  p_user_id uuid,
  p_operation_secret_hash text,
  p_factors_reset boolean,
  p_sessions_revoked boolean
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_op cms_private.mfa_recovery_operations%ROWTYPE;
  v_factors_at timestamptz;
  v_sessions_at timestamptz;
  v_completed boolean;
BEGIN
  IF p_operation_id IS NULL OR p_user_id IS NULL
     OR p_operation_secret_hash IS NULL OR p_operation_secret_hash !~ '^[a-f0-9]{64}$'
     OR p_factors_reset IS NULL OR p_sessions_revoked IS NULL THEN
    RAISE EXCEPTION 'Invalid recovery progress update' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_op
  FROM cms_private.mfa_recovery_operations
  WHERE id = p_operation_id AND user_id = p_user_id AND operation_secret_hash = p_operation_secret_hash
  FOR UPDATE;

  IF NOT FOUND OR v_op.completed_at IS NOT NULL OR v_op.expires_at <= clock_timestamp() THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  v_factors_at := coalesce(v_op.factors_reset_at, CASE WHEN p_factors_reset THEN clock_timestamp() ELSE NULL END);
  v_sessions_at := coalesce(v_op.sessions_revoked_at, CASE WHEN p_sessions_revoked THEN clock_timestamp() ELSE NULL END);
  v_completed := (v_factors_at IS NOT NULL AND v_sessions_at IS NOT NULL);

  UPDATE cms_private.mfa_recovery_operations
    SET factors_reset_at = v_factors_at,
        sessions_revoked_at = v_sessions_at,
        completed_at = CASE WHEN v_completed THEN clock_timestamp() ELSE NULL END
    WHERE id = v_op.id;

  INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
  VALUES (
    p_user_id,
    p_user_id,
    CASE WHEN v_completed THEN 'mfa_recovery_succeeded' ELSE 'mfa_recovery_step_failed' END,
    CASE WHEN v_completed THEN 'success' ELSE 'failed' END
  );

  RETURN jsonb_build_object('ok', true, 'completed', v_completed);
END;
$$;

REVOKE ALL ON FUNCTION public.cms_mfa_begin_recovery(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cms_mfa_begin_recovery(uuid, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.cms_mfa_get_recovery_operation(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cms_mfa_get_recovery_operation(uuid, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.cms_mfa_advance_recovery(uuid, uuid, text, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cms_mfa_advance_recovery(uuid, uuid, text, boolean, boolean) TO service_role;
