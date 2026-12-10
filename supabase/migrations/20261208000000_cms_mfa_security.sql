-- Apply after 20261205080000_cms_publish_snapshots.sql as postgres.
-- Enforces MFA (aal2) for Super Admin and Editor database operations and stores
-- hashed single-use MFA recovery codes and PII-free security audit events.

DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS MFA security migration as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- 1. Enforce aal2 in cms_private.content_actor for super_admin and editor.
-- Viewer remains restricted to read-only non-enquiry, non-admin-management operations.
CREATE OR REPLACE FUNCTION cms_private.content_actor(p_operation text)
RETURNS text
LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_id uuid := auth.uid();
  actor_role text;
BEGIN
  IF actor_id IS NULL OR (auth.jwt() ->> 'role') IS DISTINCT FROM 'authenticated'
     OR NOT coalesce(auth.jwt() -> 'amr' @> '[{"method":"password"}]'::jsonb, false) THEN
    RAISE EXCEPTION 'Content access forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_operation = 'read' THEN
    SELECT role INTO actor_role FROM public.admin_profiles WHERE id = actor_id AND is_active;
  ELSE
    SELECT role INTO actor_role FROM public.admin_profiles WHERE id = actor_id AND is_active FOR SHARE;
  END IF;

  IF actor_role IS NULL
     OR (p_operation = 'write' AND actor_role NOT IN ('editor', 'super_admin'))
     OR (p_operation = 'delete' AND actor_role <> 'super_admin') THEN
    RAISE EXCEPTION 'Content access forbidden' USING ERRCODE = '42501';
  END IF;

  IF actor_role IN ('super_admin', 'editor')
     AND (auth.jwt() ->> 'aal') IS DISTINCT FROM 'aal2' THEN
    RAISE EXCEPTION 'MFA verification required' USING ERRCODE = '42501';
  END IF;

  RETURN actor_role;
END;
$$;

-- 2. Enforce aal2 in administrator listing and profile mutation RPCs.
CREATE OR REPLACE FUNCTION cms_rpc_private.cms_list_admin_profiles()
RETURNS TABLE (id uuid, display_name text, role text, is_active boolean, revision integer)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
BEGIN
  IF v_actor_id IS NULL
    OR (auth.jwt() ->> 'role') IS DISTINCT FROM 'authenticated'
    OR (auth.jwt() ->> 'aal') IS DISTINCT FROM 'aal2'
    OR NOT EXISTS (
      SELECT 1 FROM public.admin_profiles AS p
      WHERE p.id = v_actor_id AND p.is_active AND p.role = 'super_admin'
    )
  THEN
    RAISE EXCEPTION 'Administrator management forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY SELECT p.id, p.display_name, p.role, p.is_active, p.revision
    FROM public.admin_profiles AS p ORDER BY p.display_name, p.id;
END;
$$;

CREATE OR REPLACE FUNCTION cms_rpc_private.cms_update_admin_profile(
  p_target_id uuid, p_role text, p_active boolean, p_expected_revision integer
)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_target public.admin_profiles%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL
    OR (auth.jwt() ->> 'role') IS DISTINCT FROM 'authenticated'
    OR (auth.jwt() ->> 'aal') IS DISTINCT FROM 'aal2'
    OR NOT EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = v_actor_id AND is_active AND role = 'super_admin'
    )
  THEN
    RAISE EXCEPTION 'Administrator management forbidden' USING ERRCODE = '42501';
  END IF;

  UPDATE cms_private.admin_change_guard SET singleton = true WHERE singleton;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Administrator write guard missing' USING ERRCODE = '55000';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE id = v_actor_id AND is_active AND role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Administrator management forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_role IS NULL OR p_role NOT IN ('super_admin', 'editor', 'viewer') OR p_active IS NULL THEN
    RAISE EXCEPTION 'Invalid profile attributes' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_target FROM public.admin_profiles WHERE id = p_target_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Administrator not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_target.revision IS DISTINCT FROM p_expected_revision THEN
    RAISE EXCEPTION 'Administrator changed' USING ERRCODE = '40001';
  END IF;

  IF v_target.role = 'super_admin' AND v_target.is_active AND (p_role <> 'super_admin' OR NOT p_active) THEN
    IF (
      SELECT count(*) FROM public.admin_profiles
      WHERE role = 'super_admin' AND is_active AND id <> p_target_id
    ) < 1 THEN
      RAISE EXCEPTION 'At least one active super_admin is required' USING ERRCODE = '23514';
    END IF;
  END IF;

  UPDATE public.admin_profiles
    SET role = p_role,
        is_active = p_active,
        revision = revision + 1
    WHERE id = p_target_id;

  INSERT INTO cms_private.admin_permission_audit (
    actor_id, target_id, old_role, new_role, old_active, new_active
  ) VALUES (
    v_actor_id, p_target_id, v_target.role, p_role, v_target.is_active, p_active
  );
END;
$$;

-- 3. Single-use MFA recovery codes (hashes only) and PII-free security audit log.
CREATE TABLE cms_private.mfa_recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.admin_profiles(id) ON DELETE CASCADE,
  code_hash text NOT NULL CHECK (code_hash ~ '^[a-f0-9]{64}$'),
  used_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (user_id, code_hash)
);

CREATE INDEX mfa_recovery_codes_unused_idx
  ON cms_private.mfa_recovery_codes (user_id) WHERE used_at IS NULL;

ALTER TABLE cms_private.mfa_recovery_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE cms_private.mfa_recovery_codes FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE cms_private.security_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NULL,
  target_user_id uuid NULL,
  event_type text NOT NULL CHECK (char_length(event_type) BETWEEN 1 AND 80),
  outcome text NOT NULL CHECK (outcome IN ('success', 'denied', 'failed')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX security_audit_log_created_idx ON cms_private.security_audit_log (created_at DESC);

ALTER TABLE cms_private.security_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE cms_private.security_audit_log FROM PUBLIC, anon, authenticated, service_role;

-- 4. Server-only RPCs for recovery code management and security audit logging.
CREATE FUNCTION public.cms_mfa_replace_recovery_codes(p_user_id uuid, p_code_hashes text[])
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_hash text;
BEGIN
  IF p_user_id IS NULL OR p_code_hashes IS NULL OR array_length(p_code_hashes, 1) IS NULL
     OR array_length(p_code_hashes, 1) > 16 THEN
    RAISE EXCEPTION 'Invalid recovery codes' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.admin_profiles WHERE id = p_user_id AND is_active) THEN
    RAISE EXCEPTION 'Administrator unavailable' USING ERRCODE = '42501';
  END IF;

  DELETE FROM cms_private.mfa_recovery_codes WHERE user_id = p_user_id;

  FOREACH v_hash IN ARRAY p_code_hashes LOOP
    IF v_hash IS NULL OR v_hash !~ '^[a-f0-9]{64}$' THEN
      RAISE EXCEPTION 'Invalid recovery code digest' USING ERRCODE = '22023';
    END IF;
    INSERT INTO cms_private.mfa_recovery_codes (user_id, code_hash) VALUES (p_user_id, v_hash);
  END LOOP;

  INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
  VALUES (p_user_id, p_user_id, 'mfa_recovery_codes_generated', 'success');
END;
$$;

CREATE FUNCTION public.cms_mfa_consume_recovery_code(p_user_id uuid, p_code_hash text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_code_id uuid;
BEGIN
  IF p_user_id IS NULL OR p_code_hash IS NULL OR p_code_hash !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Invalid recovery code' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE id = p_user_id AND is_active AND role IN ('super_admin', 'editor')
  ) THEN
    INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
    VALUES (p_user_id, p_user_id, 'mfa_recovery_attempted', 'denied');
    RETURN false;
  END IF;

  SELECT id INTO v_code_id
  FROM cms_private.mfa_recovery_codes
  WHERE user_id = p_user_id AND code_hash = p_code_hash AND used_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
    VALUES (p_user_id, p_user_id, 'mfa_recovery_attempted', 'failed');
    RETURN false;
  END IF;

  UPDATE cms_private.mfa_recovery_codes
    SET used_at = clock_timestamp()
    WHERE id = v_code_id;

  INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
  VALUES (p_user_id, p_user_id, 'mfa_recovery_succeeded', 'success');

  RETURN true;
END;
$$;

CREATE FUNCTION public.cms_security_audit_event(
  p_actor_id uuid, p_target_user_id uuid, p_event_type text, p_outcome text
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF p_event_type IS NULL OR char_length(p_event_type) NOT BETWEEN 1 AND 80
     OR p_outcome NOT IN ('success', 'denied', 'failed') THEN
    RAISE EXCEPTION 'Invalid security audit event' USING ERRCODE = '22023';
  END IF;
  INSERT INTO cms_private.security_audit_log (actor_id, target_user_id, event_type, outcome)
  VALUES (p_actor_id, p_target_user_id, p_event_type, p_outcome);
END;
$$;

REVOKE ALL ON FUNCTION public.cms_mfa_replace_recovery_codes(uuid, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cms_mfa_replace_recovery_codes(uuid, text[]) TO service_role;

REVOKE ALL ON FUNCTION public.cms_mfa_consume_recovery_code(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cms_mfa_consume_recovery_code(uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.cms_security_audit_event(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cms_security_audit_event(uuid, uuid, text, text) TO service_role;
