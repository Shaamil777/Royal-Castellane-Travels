-- Transition CMS database authorization from mandatory AAL2/MFA to password-only authentication
-- while preserving authenticated password AMR, active-profile, role, permission, and audit checks.
-- Leaves existing MFA tables and RPCs untouched.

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

  RETURN actor_role;
END;
$$;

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
    OR NOT coalesce(auth.jwt() -> 'amr' @> '[{"method":"password"}]'::jsonb, false)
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
    OR NOT coalesce(auth.jwt() -> 'amr' @> '[{"method":"password"}]'::jsonb, false)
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
    actor_id, target_id, previous_role, new_role, previously_active, currently_active
  ) VALUES (
    v_actor_id, p_target_id, v_target.role, p_role, v_target.is_active, p_active
  );
END;
$$;
