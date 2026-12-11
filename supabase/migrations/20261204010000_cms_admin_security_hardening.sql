-- Apply after 20261204000000_cms_admin_profiles.sql as the trusted project owner.
-- Keep cms_private and cms_rpc_private out of the PostgREST exposed schemas.
-- The migration runner owns the transaction and records this migration in the same batch.

DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS security hardening as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

ALTER SCHEMA cms_private OWNER TO postgres;
ALTER TABLE public.admin_profiles OWNER TO postgres;
ALTER TABLE cms_private.admin_change_guard OWNER TO postgres;
ALTER TABLE cms_private.admin_permission_audit OWNER TO postgres;

CREATE SCHEMA cms_rpc_private AUTHORIZATION postgres;

ALTER FUNCTION public.cms_list_admin_profiles() SET SCHEMA cms_rpc_private;
ALTER FUNCTION public.cms_update_admin_profile(uuid, text, boolean, integer)
  SET SCHEMA cms_rpc_private;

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
    OR NOT EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = v_actor_id AND is_active AND role = 'super_admin'
    )
  THEN
    RAISE EXCEPTION 'Administrator management forbidden' USING ERRCODE = '42501';
  END IF;

  -- An update serializes writes and makes stale repeatable-read writers fail.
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
  IF v_target.role = p_role AND v_target.is_active = p_active THEN
    RETURN;
  END IF;
  IF v_target.role = 'super_admin' AND v_target.is_active AND (p_role <> 'super_admin' OR NOT p_active)
    AND NOT EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id <> p_target_id AND role = 'super_admin' AND is_active
    ) THEN
    RAISE EXCEPTION 'At least one active super administrator is required' USING ERRCODE = '23514';
  END IF;

  UPDATE public.admin_profiles
    SET role = p_role, is_active = p_active, revision = revision + 1
    WHERE id = p_target_id;
  INSERT INTO cms_private.admin_permission_audit
    (actor_id, target_id, previous_role, new_role, previously_active, currently_active)
    VALUES (v_actor_id, p_target_id, v_target.role, p_role, v_target.is_active, p_active);
END;
$$;

CREATE FUNCTION public.cms_list_admin_profiles()
RETURNS TABLE (id uuid, display_name text, role text, is_active boolean, revision integer)
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT * FROM cms_rpc_private.cms_list_admin_profiles();
$$;

CREATE FUNCTION public.cms_update_admin_profile(
  p_target_id uuid, p_role text, p_active boolean, p_expected_revision integer
)
RETURNS void
LANGUAGE sql VOLATILE SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT cms_rpc_private.cms_update_admin_profile(p_target_id, p_role, p_active, p_expected_revision);
$$;

CREATE TABLE cms_private.admin_bootstrap (
  singleton boolean PRIMARY KEY CHECK (singleton),
  admin_id uuid NOT NULL,
  approval_reference text NOT NULL CHECK (length(btrim(approval_reference)) > 0),
  bootstrapped_at timestamptz NOT NULL DEFAULT now(),
  operator_db_role name NOT NULL DEFAULT session_user
);

CREATE FUNCTION cms_private.cms_bootstrap_super_admin(
  p_auth_user_id uuid, p_display_name text, p_approval_reference text
)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Administrator bootstrap forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_auth_user_id IS NULL OR p_display_name IS NULL
    OR length(btrim(p_display_name)) NOT BETWEEN 1 AND 120
    OR p_approval_reference IS NULL OR btrim(p_approval_reference) = ''
  THEN
    RAISE EXCEPTION 'Invalid administrator bootstrap input' USING ERRCODE = '22023';
  END IF;

  UPDATE cms_private.admin_change_guard SET singleton = true WHERE singleton;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Administrator write guard missing' USING ERRCODE = '55000';
  END IF;

  IF EXISTS (SELECT 1 FROM cms_private.admin_bootstrap)
    OR EXISTS (SELECT 1 FROM public.admin_profiles WHERE role = 'super_admin' AND is_active)
  THEN
    RAISE EXCEPTION 'Administrator bootstrap already initialized' USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_auth_user_id) THEN
    RAISE EXCEPTION 'Approved Auth identity not found' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (SELECT 1 FROM public.admin_profiles WHERE id = p_auth_user_id) THEN
    RAISE EXCEPTION 'Administrator profile already exists' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.admin_profiles (id, display_name, role, is_active)
    VALUES (p_auth_user_id, btrim(p_display_name), 'super_admin', true);
  INSERT INTO cms_private.admin_bootstrap (singleton, admin_id, approval_reference)
    VALUES (true, p_auth_user_id, btrim(p_approval_reference));
END;
$$;

ALTER FUNCTION cms_rpc_private.cms_list_admin_profiles() OWNER TO postgres;
ALTER FUNCTION cms_rpc_private.cms_update_admin_profile(uuid, text, boolean, integer) OWNER TO postgres;
ALTER FUNCTION public.cms_list_admin_profiles() OWNER TO postgres;
ALTER FUNCTION public.cms_update_admin_profile(uuid, text, boolean, integer) OWNER TO postgres;
ALTER FUNCTION cms_private.cms_bootstrap_super_admin(uuid, text, text) OWNER TO postgres;

REVOKE ALL ON SCHEMA cms_private, cms_rpc_private
  FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public, cms_rpc_private TO authenticated;

REVOKE ALL ON TABLE public.admin_profiles, cms_private.admin_change_guard,
  cms_private.admin_permission_audit, cms_private.admin_bootstrap
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT (id, display_name, role, is_active) ON TABLE public.admin_profiles TO authenticated;

REVOKE ALL ON ALL SEQUENCES IN SCHEMA cms_private
  FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION
  public.cms_list_admin_profiles(),
  public.cms_update_admin_profile(uuid, text, boolean, integer),
  cms_rpc_private.cms_list_admin_profiles(),
  cms_rpc_private.cms_update_admin_profile(uuid, text, boolean, integer),
  cms_private.cms_bootstrap_super_admin(uuid, text, text)
  FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  public.cms_list_admin_profiles(),
  public.cms_update_admin_profile(uuid, text, boolean, integer),
  cms_rpc_private.cms_list_admin_profiles(),
  cms_rpc_private.cms_update_admin_profile(uuid, text, boolean, integer)
  TO authenticated;
