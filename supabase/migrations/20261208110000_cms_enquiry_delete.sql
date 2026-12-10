-- Super Admin-only atomic enquiry deletion RPC (removes enquiry and all linked child records cleanly).

CREATE OR REPLACE FUNCTION cms_rpc_private.cms_enquiry_delete(p_enquiry_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
BEGIN
  IF p_enquiry_id IS NULL THEN
    RAISE EXCEPTION 'Enquiry ID is required' USING ERRCODE = '22023';
  END IF;

  -- Verify active authenticated password session via existing enquiry_actor helper
  PERFORM cms_private.enquiry_actor(true);

  -- Enforce Super Admin-only deletion at the database layer
  IF v_actor_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE id = v_actor_id AND is_active = true AND role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Only Super Admins can permanently delete enquiries' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM cms_private.enquiries WHERE id = p_enquiry_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Enquiry not found' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM cms_private.admin_notification_reads
  WHERE notification_id IN (
    SELECT id FROM cms_private.admin_notifications WHERE enquiry_id = p_enquiry_id
  );
  DELETE FROM cms_private.admin_notifications WHERE enquiry_id = p_enquiry_id;
  DELETE FROM cms_private.email_outbox WHERE enquiry_id = p_enquiry_id;
  DELETE FROM cms_private.enquiry_reads WHERE enquiry_id = p_enquiry_id;
  DELETE FROM cms_private.enquiry_notes WHERE enquiry_id = p_enquiry_id;
  DELETE FROM cms_private.enquiry_status_history WHERE enquiry_id = p_enquiry_id;
  DELETE FROM cms_private.enquiry_requests WHERE enquiry_id = p_enquiry_id;
  DELETE FROM cms_private.enquiries WHERE id = p_enquiry_id;

  RETURN jsonb_build_object('deleted', true, 'id', p_enquiry_id);
END;
$$;

REVOKE ALL ON FUNCTION cms_rpc_private.cms_enquiry_delete(uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cms_enquiry_delete(p_enquiry_id uuid)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT cms_rpc_private.cms_enquiry_delete(p_enquiry_id);
$$;

REVOKE ALL ON FUNCTION public.cms_enquiry_delete(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cms_enquiry_delete(uuid) TO authenticated;
