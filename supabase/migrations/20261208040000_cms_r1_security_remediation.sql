-- R1 Local Security Defect Remediation:
-- 1. Fix cms_rpc_private.cms_update_admin_profile audit column names on cms_private.admin_permission_audit.
-- 2. Enforce explicit service_role principal verification inside enquiry rotation RPCs.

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
    actor_id, target_id, previous_role, new_role, previously_active, currently_active
  ) VALUES (
    v_actor_id, p_target_id, v_target.role, p_role, v_target.is_active, p_active
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.cms_enquiry_export_for_rotation(
  p_limit integer DEFAULT 50,
  p_target_key_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_enquiries jsonb;
  v_notes jsonb;
  v_lim integer := least(greatest(coalesce(p_limit, 50), 1), 200);
BEGIN
  IF coalesce(nullif(auth.jwt() ->> 'role', ''), current_setting('role', true)) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb) INTO v_enquiries
  FROM (
    SELECT id, request_id, pii_ciphertext, pii_key_id, name, phone, email, destination, travel_date, travellers, message, source
    FROM cms_private.enquiries
    WHERE pii_ciphertext IS NULL
       OR (p_target_key_id IS NOT NULL AND (pii_key_id IS DISTINCT FROM p_target_key_id OR hmac_key_id IS DISTINCT FROM p_target_key_id))
    ORDER BY received_at ASC, id ASC
    LIMIT v_lim
  ) AS e;

  SELECT coalesce(jsonb_agg(to_jsonb(n)), '[]'::jsonb) INTO v_notes
  FROM (
    SELECT id, enquiry_id, body, body_ciphertext, body_key_id
    FROM cms_private.enquiry_notes
    WHERE body_ciphertext IS NULL
       OR (p_target_key_id IS NOT NULL AND body_key_id IS DISTINCT FROM p_target_key_id)
    ORDER BY created_at ASC, id ASC
    LIMIT v_lim
  ) AS n;

  RETURN jsonb_build_object('enquiries', v_enquiries, 'notes', v_notes);
END;
$$;

CREATE OR REPLACE FUNCTION public.cms_enquiry_apply_rotation(
  p_enquiry_updates jsonb,
  p_note_updates jsonb
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  item jsonb;
  v_enq_count integer := 0;
  v_note_count integer := 0;
BEGIN
  IF coalesce(nullif(auth.jwt() ->> 'role', ''), current_setting('role', true)) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;

  IF p_enquiry_updates IS NOT NULL THEN
    FOR item IN SELECT * FROM jsonb_array_elements(p_enquiry_updates) LOOP
      UPDATE cms_private.enquiries
      SET pii_ciphertext = item -> 'pii_ciphertext',
          pii_key_id = item ->> 'pii_key_id',
          fingerprint_hmac = item ->> 'fingerprint_hmac',
          phone_hmac = item ->> 'phone_hmac',
          email_hmac = item ->> 'email_hmac',
          hmac_key_id = item ->> 'hmac_key_id',
          name = NULL, phone = NULL, email = NULL, destination = NULL,
          travel_date = NULL, travellers = NULL, message = NULL, fingerprint = NULL
      WHERE id = (item ->> 'id')::uuid;
      IF FOUND THEN v_enq_count := v_enq_count + 1; END IF;
    END LOOP;
  END IF;

  IF p_note_updates IS NOT NULL THEN
    FOR item IN SELECT * FROM jsonb_array_elements(p_note_updates) LOOP
      UPDATE cms_private.enquiry_notes
      SET body_ciphertext = item -> 'body_ciphertext',
          body_key_id = item ->> 'body_key_id',
          body = NULL
      WHERE id = (item ->> 'id')::uuid;
      IF FOUND THEN v_note_count := v_note_count + 1; END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object('enquiries_updated', v_enq_count, 'notes_updated', v_note_count);
END;
$$;

REVOKE ALL ON FUNCTION
  cms_rpc_private.cms_update_admin_profile(uuid, text, boolean, integer),
  public.cms_enquiry_export_for_rotation(integer, text),
  public.cms_enquiry_apply_rotation(jsonb, jsonb)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION cms_rpc_private.cms_update_admin_profile(uuid, text, boolean, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cms_enquiry_export_for_rotation(integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.cms_enquiry_apply_rotation(jsonb, jsonb) TO service_role;
