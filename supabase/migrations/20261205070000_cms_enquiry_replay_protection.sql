-- Apply as postgres in one transaction with enquiry intake paused and drained.
-- Use the intake lock so the backfill and RPC switch see a consistent set of request IDs.
SELECT pg_catalog.pg_advisory_xact_lock(146927172, 1);

CREATE TABLE cms_private.enquiry_requests (
  request_id uuid PRIMARY KEY,
  enquiry_id uuid NOT NULL REFERENCES cms_private.enquiries(id)
);

ALTER TABLE cms_private.enquiry_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE cms_private.enquiry_requests FROM PUBLIC, anon, authenticated, service_role;

INSERT INTO cms_private.enquiry_requests (request_id, enquiry_id)
SELECT request_id, id FROM cms_private.enquiries;

CREATE OR REPLACE FUNCTION public.cms_enquiry_submit(p_request_id uuid, p_name text, p_phone text, p_email text, p_destination text, p_travel_date date, p_travellers integer, p_message text, p_source text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  digest bytea;
  previous_digest bytea;
  matched_enquiry_id uuid;
  cutoff timestamptz;
BEGIN
  IF p_request_id IS NULL OR p_name IS NULL OR p_phone IS NULL
     OR p_source IS NULL OR p_source NOT IN ('contact', 'homepage-booking') THEN
    RAISE EXCEPTION 'Invalid enquiry' USING ERRCODE = '22023';
  END IF;
  digest := sha256(convert_to(jsonb_build_array(
    p_name, p_phone, p_email, p_destination, p_travel_date, p_travellers, p_message, p_source
  )::text, 'UTF8'));

  PERFORM pg_advisory_xact_lock(146927172, 1);
  cutoff := clock_timestamp();

  SELECT e.fingerprint INTO previous_digest
  FROM cms_private.enquiry_requests AS r
  JOIN cms_private.enquiries AS e ON e.id = r.enquiry_id
  WHERE r.request_id = p_request_id;
  IF FOUND THEN
    IF previous_digest <> digest THEN
      RAISE EXCEPTION 'Enquiry request changed' USING ERRCODE = '23505';
    END IF;
    RETURN to_jsonb('accepted'::text);
  END IF;

  IF p_travel_date < (cutoff AT TIME ZONE 'Asia/Kolkata')::date THEN
    RAISE EXCEPTION 'Invalid travel date' USING ERRCODE = '22023';
  END IF;

  -- Only new request IDs are subject to the fingerprint window.
  SELECT id INTO matched_enquiry_id FROM cms_private.enquiries
  WHERE fingerprint = digest AND received_at >= cutoff - interval '10 minutes'
  ORDER BY received_at DESC, id DESC LIMIT 1;

  IF NOT FOUND THEN
    IF (SELECT count(*) FROM cms_private.enquiries
        WHERE ltrim(phone, '+') = ltrim(p_phone, '+') AND received_at >= cutoff - interval '1 hour') >= 5
       OR (SELECT count(*) FROM cms_private.enquiries
        WHERE received_at >= cutoff - interval '1 hour') >= 120 THEN
      RETURN to_jsonb('limited'::text);
    END IF;

    INSERT INTO cms_private.enquiries
      (request_id, fingerprint, name, phone, email, destination, travel_date, travellers, message, source)
    VALUES (p_request_id, digest, p_name, p_phone, p_email, p_destination, p_travel_date, p_travellers, p_message, p_source)
    RETURNING id INTO matched_enquiry_id;
  END IF;

  INSERT INTO cms_private.enquiry_requests (request_id, enquiry_id)
  VALUES (p_request_id, matched_enquiry_id);

  RETURN to_jsonb('accepted'::text);
END;
$$;
