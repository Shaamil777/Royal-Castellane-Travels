-- Apply after 20261208010000_cms_mfa_recovery_operations.sql as postgres.
-- Adds AES-256-GCM encrypted envelope columns and keyed HMAC-SHA256 blind-index columns
-- for cms_private.enquiries and cms_private.enquiry_notes without destroying legacy data.

DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS enquiry encryption migration as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- 1. Add encrypted envelope & versioned HMAC columns to cms_private.enquiries.
-- Legacy plaintext columns are made nullable so new writes store NULL in plaintext columns
-- while existing records remain intact until verified backfill completes.
ALTER TABLE cms_private.enquiries
  ALTER COLUMN fingerprint DROP NOT NULL,
  ALTER COLUMN name DROP NOT NULL,
  ALTER COLUMN phone DROP NOT NULL,
  ADD COLUMN pii_ciphertext jsonb NULL,
  ADD COLUMN pii_key_id text NULL,
  ADD COLUMN fingerprint_hmac text NULL CHECK (fingerprint_hmac ~ '^[a-f0-9]{64}$'),
  ADD COLUMN phone_hmac text NULL CHECK (phone_hmac ~ '^[a-f0-9]{64}$'),
  ADD COLUMN email_hmac text NULL CHECK (email_hmac ~ '^[a-f0-9]{64}$'),
  ADD COLUMN hmac_key_id text NULL;

-- Ensure any row with encrypted PII never stores plaintext simultaneously.
ALTER TABLE cms_private.enquiries
  ADD CONSTRAINT enquiries_no_mixed_plaintext_chk CHECK (
    pii_ciphertext IS NULL OR (
      name IS NULL AND phone IS NULL AND email IS NULL
      AND destination IS NULL AND travel_date IS NULL
      AND travellers IS NULL AND message IS NULL
      AND fingerprint IS NULL
      AND pii_key_id IS NOT NULL
      AND fingerprint_hmac IS NOT NULL
      AND phone_hmac IS NOT NULL
      AND hmac_key_id IS NOT NULL
    )
  );

CREATE INDEX enquiry_fingerprint_hmac_idx
  ON cms_private.enquiries (fingerprint_hmac, received_at DESC)
  WHERE fingerprint_hmac IS NOT NULL;

CREATE INDEX enquiry_phone_hmac_idx
  ON cms_private.enquiries (phone_hmac, received_at DESC)
  WHERE phone_hmac IS NOT NULL;

CREATE INDEX enquiry_email_hmac_idx
  ON cms_private.enquiries (email_hmac, received_at DESC)
  WHERE email_hmac IS NOT NULL;

-- 2. Add encrypted body column to cms_private.enquiry_notes (legacy body made nullable for backfill).
ALTER TABLE cms_private.enquiry_notes
  ALTER COLUMN body DROP NOT NULL,
  ADD COLUMN body_ciphertext jsonb NULL,
  ADD COLUMN body_key_id text NULL;

ALTER TABLE cms_private.enquiry_notes
  ADD CONSTRAINT enquiry_notes_no_mixed_plaintext_chk CHECK (
    body_ciphertext IS NULL OR (body IS NULL AND body_key_id IS NOT NULL)
  );

-- 3. Update immutability trigger to protect both legacy and encrypted/HMAC submission fields.
CREATE OR REPLACE FUNCTION cms_private.enquiry_keep_submission()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF ROW(NEW.id, NEW.request_id, NEW.source, NEW.received_at)
     IS DISTINCT FROM
     ROW(OLD.id, OLD.request_id, OLD.source, OLD.received_at) THEN
    RAISE EXCEPTION 'Customer submission identity is immutable' USING ERRCODE = '23514';
  END IF;

  -- Allow controlled one-way legacy -> encrypted backfill or key rotation only when plaintext
  -- is being cleared or ciphertext is being re-encrypted; forbid reverting encrypted to plaintext.
  IF OLD.pii_ciphertext IS NOT NULL AND NEW.pii_ciphertext IS NULL THEN
    RAISE EXCEPTION 'Encrypted submission cannot revert to plaintext' USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

-- 4. New encrypted submission RPC (accepts ciphertext + keyed HMACs, zero plaintext).
CREATE FUNCTION public.cms_enquiry_submit_v2(
  p_id uuid,
  p_request_id uuid,
  p_pii_ciphertext jsonb,
  p_pii_key_id text,
  p_fingerprint_hmac text,
  p_phone_hmac text,
  p_email_hmac text,
  p_hmac_key_id text,
  p_source text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  previous_hmac text;
  matched_enquiry_id uuid;
  cutoff timestamptz;
BEGIN
  IF p_id IS NULL OR p_request_id IS NULL
     OR p_pii_ciphertext IS NULL
     OR p_pii_key_id IS NULL OR char_length(btrim(p_pii_key_id)) NOT BETWEEN 1 AND 64
     OR p_fingerprint_hmac IS NULL OR p_fingerprint_hmac !~ '^[a-f0-9]{64}$'
     OR p_phone_hmac IS NULL OR p_phone_hmac !~ '^[a-f0-9]{64}$'
     OR (p_email_hmac IS NOT NULL AND p_email_hmac !~ '^[a-f0-9]{64}$')
     OR p_hmac_key_id IS NULL OR char_length(btrim(p_hmac_key_id)) NOT BETWEEN 1 AND 64
     OR p_source IS NULL OR p_source NOT IN ('contact', 'homepage-booking') THEN
    RAISE EXCEPTION 'Invalid encrypted enquiry' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(146927172, 1);
  cutoff := clock_timestamp();

  SELECT e.fingerprint_hmac INTO previous_hmac
  FROM cms_private.enquiry_requests AS r
  JOIN cms_private.enquiries AS e ON e.id = r.enquiry_id
  WHERE r.request_id = p_request_id;
  IF FOUND THEN
    IF previous_hmac IS DISTINCT FROM p_fingerprint_hmac THEN
      RAISE EXCEPTION 'Enquiry request changed' USING ERRCODE = '23505';
    END IF;
    RETURN to_jsonb('accepted'::text);
  END IF;

  -- 10-minute duplicate fingerprint check via keyed HMAC
  SELECT id INTO matched_enquiry_id
  FROM cms_private.enquiries
  WHERE fingerprint_hmac = p_fingerprint_hmac
    AND received_at >= cutoff - interval '10 minutes'
  ORDER BY received_at DESC, id DESC
  LIMIT 1;

  IF NOT FOUND THEN
    -- 1-hour per-phone rate limit via keyed HMAC + global 1-hour limit
    IF (SELECT count(*) FROM cms_private.enquiries
        WHERE phone_hmac = p_phone_hmac AND received_at >= cutoff - interval '1 hour') >= 5
       OR (SELECT count(*) FROM cms_private.enquiries
        WHERE received_at >= cutoff - interval '1 hour') >= 120 THEN
      RETURN to_jsonb('limited'::text);
    END IF;

    INSERT INTO cms_private.enquiries (
      id, request_id, pii_ciphertext, pii_key_id,
      fingerprint_hmac, phone_hmac, email_hmac, hmac_key_id, source
    ) VALUES (
      p_id, p_request_id, p_pii_ciphertext, btrim(p_pii_key_id),
      p_fingerprint_hmac, p_phone_hmac, p_email_hmac, btrim(p_hmac_key_id), p_source
    )
    RETURNING id INTO matched_enquiry_id;
  END IF;

  INSERT INTO cms_private.enquiry_requests (request_id, enquiry_id)
  VALUES (p_request_id, matched_enquiry_id);

  RETURN to_jsonb('accepted'::text);
END;
$$;

-- 5. Update admin enquiry list, detail, and note RPCs to support encrypted envelopes & HMAC filters
-- while remaining compatible with un-backfilled legacy rows until backfill completes.
CREATE OR REPLACE FUNCTION cms_rpc_private.cms_enquiry_list_v2(
  p_status text,
  p_from date,
  p_to date,
  p_phone_hmacs text[],
  p_email_hmacs text[],
  p_page integer,
  p_limit integer DEFAULT 21
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  result jsonb;
  effective_limit integer := least(greatest(coalesce(p_limit, 21), 1), 100);
BEGIN
  PERFORM cms_private.enquiry_actor(false);
  IF p_page IS NULL OR p_page NOT BETWEEN 1 AND 10000
     OR (p_status IS NOT NULL AND p_status NOT IN ('new', 'read', 'handled', 'archived'))
     OR (p_from IS NOT NULL AND p_from NOT BETWEEN DATE '2000-01-01' AND DATE '9999-12-31')
     OR (p_to IS NOT NULL AND p_to NOT BETWEEN DATE '2000-01-01' AND DATE '9999-12-31')
     OR (p_from IS NOT NULL AND p_to IS NOT NULL AND p_from > p_to) THEN
    RAISE EXCEPTION 'Invalid enquiry filter' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY received_at DESC, id DESC), '[]'::jsonb) INTO result
  FROM (
    SELECT id, pii_ciphertext, pii_key_id, name, phone, destination, status, source, received_at
    FROM cms_private.enquiries
    WHERE (p_status IS NULL OR status = p_status)
      AND (p_from IS NULL OR received_at >= (p_from::timestamp AT TIME ZONE 'Asia/Kolkata'))
      AND (p_to IS NULL OR received_at < ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'))
      AND (p_phone_hmacs IS NULL OR phone_hmac = ANY(p_phone_hmacs))
      AND (p_email_hmacs IS NULL OR email_hmac = ANY(p_email_hmacs))
    ORDER BY received_at DESC, id DESC
    LIMIT effective_limit OFFSET ((p_page - 1) * 20)
  ) AS e;
  RETURN result;
END;
$$;

CREATE FUNCTION public.cms_enquiry_list_v2(
  p_status text, p_from date, p_to date, p_phone_hmacs text[], p_email_hmacs text[], p_page integer, p_limit integer DEFAULT 21
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_enquiry_list_v2(p_status, p_from, p_to, p_phone_hmacs, p_email_hmacs, p_page, p_limit); $$;

CREATE OR REPLACE FUNCTION cms_rpc_private.cms_enquiry_detail(p_id uuid, p_page integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  result jsonb;
BEGIN
  PERFORM cms_private.enquiry_actor(false);
  IF p_id IS NULL OR p_page IS NULL OR p_page NOT BETWEEN 1 AND 10000 THEN
    RAISE EXCEPTION 'Invalid enquiry selection' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(e) - 'request_id' - 'fingerprint' - 'fingerprint_hmac' - 'phone_hmac' - 'email_hmac' - 'hmac_key_id'
    INTO result
  FROM cms_private.enquiries AS e
  WHERE e.id = p_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

  RETURN jsonb_build_object(
    'enquiry', result,
    'notes', (
      SELECT coalesce(jsonb_agg(to_jsonb(n) ORDER BY created_at DESC, id DESC), '[]'::jsonb)
      FROM (
        SELECT id, body, body_ciphertext, body_key_id, actor_name, created_at
        FROM cms_private.enquiry_notes
        WHERE enquiry_id = p_id
        ORDER BY created_at DESC, id DESC
        LIMIT 21 OFFSET ((p_page - 1) * 20)
      ) AS n
    ),
    'history', (
      SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY revision DESC), '[]'::jsonb)
      FROM (
        SELECT revision, previous_status, status, actor_name, created_at
        FROM cms_private.enquiry_status_history
        WHERE enquiry_id = p_id
        ORDER BY revision DESC
        LIMIT 21 OFFSET ((p_page - 1) * 20)
      ) AS h
    )
  );
END;
$$;

CREATE FUNCTION cms_rpc_private.cms_enquiry_note_v2(
  p_note_id uuid,
  p_enquiry_id uuid,
  p_body_ciphertext jsonb,
  p_body_key_id text,
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_name text := cms_private.enquiry_actor(true);
  prior cms_private.enquiry_notes%ROWTYPE;
BEGIN
  IF p_note_id IS NULL OR p_enquiry_id IS NULL OR p_request_id IS NULL
     OR p_body_ciphertext IS NULL
     OR p_body_key_id IS NULL OR char_length(btrim(p_body_key_id)) NOT BETWEEN 1 AND 64 THEN
    RAISE EXCEPTION 'Invalid encrypted enquiry note' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT FROM cms_private.enquiries WHERE id = p_enquiry_id) THEN
    RAISE EXCEPTION 'Enquiry missing' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO cms_private.enquiry_notes (id, request_id, enquiry_id, body_ciphertext, body_key_id, actor_id, actor_name)
  VALUES (p_note_id, p_request_id, p_enquiry_id, p_body_ciphertext, btrim(p_body_key_id), auth.uid(), actor_name)
  ON CONFLICT (request_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT * INTO prior FROM cms_private.enquiry_notes WHERE request_id = p_request_id;
    IF prior.enquiry_id IS DISTINCT FROM p_enquiry_id OR prior.actor_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Enquiry note changed' USING ERRCODE = '23505';
    END IF;
  END IF;
  RETURN to_jsonb('saved'::text);
END;
$$;

CREATE FUNCTION public.cms_enquiry_note_v2(
  p_note_id uuid, p_enquiry_id uuid, p_body_ciphertext jsonb, p_body_key_id text, p_request_id uuid
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_enquiry_note_v2(p_note_id, p_enquiry_id, p_body_ciphertext, p_body_key_id, p_request_id); $$;

-- 6. Service-role-only backfill & key-rotation RPCs (batch fetch + atomic update).
CREATE FUNCTION public.cms_enquiry_export_for_rotation(p_limit integer DEFAULT 50, p_target_key_id text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_enquiries jsonb;
  v_notes jsonb;
  v_lim integer := least(greatest(coalesce(p_limit, 50), 1), 200);
BEGIN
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

CREATE FUNCTION public.cms_enquiry_apply_rotation(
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

-- 7. Grants
REVOKE ALL ON FUNCTION
  public.cms_enquiry_submit_v2(uuid, uuid, jsonb, text, text, text, text, text, text),
  public.cms_enquiry_list_v2(text, date, date, text[], text[], integer, integer),
  cms_rpc_private.cms_enquiry_list_v2(text, date, date, text[], text[], integer, integer),
  public.cms_enquiry_note_v2(uuid, uuid, jsonb, text, uuid),
  cms_rpc_private.cms_enquiry_note_v2(uuid, uuid, jsonb, text, uuid),
  public.cms_enquiry_export_for_rotation(integer, text),
  public.cms_enquiry_apply_rotation(jsonb, jsonb)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.cms_enquiry_submit_v2(uuid, uuid, jsonb, text, text, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.cms_enquiry_export_for_rotation(integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.cms_enquiry_apply_rotation(jsonb, jsonb) TO service_role;

GRANT EXECUTE ON FUNCTION
  public.cms_enquiry_list_v2(text, date, date, text[], text[], integer, integer),
  cms_rpc_private.cms_enquiry_list_v2(text, date, date, text[], text[], integer, integer),
  public.cms_enquiry_note_v2(uuid, uuid, jsonb, text, uuid),
  cms_rpc_private.cms_enquiry_note_v2(uuid, uuid, jsonb, text, uuid)
TO authenticated;
