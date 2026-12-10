-- Milestone 2 local verification. Review separately before any hosted deployment.
BEGIN;

CREATE TABLE public.admin_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE RESTRICT,
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 120),
  role text NOT NULL CHECK (role IN ('super_admin', 'editor', 'viewer')),
  is_active boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0)
);

ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, display_name, role, is_active) ON public.admin_profiles TO authenticated;
CREATE POLICY read_own_admin_profile ON public.admin_profiles FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE SCHEMA cms_private;
REVOKE ALL ON SCHEMA cms_private FROM PUBLIC, anon, authenticated;

CREATE TABLE cms_private.admin_change_guard (
  singleton boolean PRIMARY KEY CHECK (singleton)
);
INSERT INTO cms_private.admin_change_guard VALUES (true);

CREATE TABLE cms_private.admin_permission_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL,
  target_id uuid NOT NULL,
  previous_role text NOT NULL,
  new_role text NOT NULL,
  previously_active boolean NOT NULL,
  currently_active boolean NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION public.cms_list_admin_profiles()
RETURNS TABLE (id uuid, display_name text, role text, is_active boolean, revision integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_profiles AS p
    WHERE p.id = auth.uid() AND p.is_active AND p.role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Administrator management forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY SELECT p.id, p.display_name, p.role, p.is_active, p.revision
    FROM public.admin_profiles AS p ORDER BY p.display_name, p.id;
END;
$$;

CREATE FUNCTION public.cms_update_admin_profile(
  p_target_id uuid, p_role text, p_active boolean, p_expected_revision integer
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_target public.admin_profiles%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE id = v_actor_id AND is_active AND role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Administrator management forbidden' USING ERRCODE = '42501';
  END IF;

  -- A real row update serializes permission writes and forces concurrent
  -- repeatable-read transactions with a stale snapshot to abort.
  UPDATE cms_private.admin_change_guard SET singleton = true WHERE singleton;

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

REVOKE ALL ON FUNCTION public.cms_list_admin_profiles() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cms_update_admin_profile(uuid, text, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cms_list_admin_profiles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.cms_update_admin_profile(uuid, text, boolean, integer) TO authenticated;

COMMIT;
