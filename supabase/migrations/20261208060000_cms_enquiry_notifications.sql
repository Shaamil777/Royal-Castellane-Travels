-- P1: Enquiry read/unread tracking, PII-free notification center, and durable staff email outbox.

-- 1. Explicit per-admin enquiry read tracking (independent of enquiry workflow status).
CREATE TABLE cms_private.enquiry_reads (
  enquiry_id uuid NOT NULL REFERENCES cms_private.enquiries(id) ON DELETE CASCADE,
  admin_id uuid NOT NULL REFERENCES public.admin_profiles(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (enquiry_id, admin_id)
);

-- 2. PII-free incoming enquiry notifications and per-admin read markers.
CREATE TABLE cms_private.admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('enquiry_received')),
  enquiry_id uuid NOT NULL REFERENCES cms_private.enquiries(id) ON DELETE CASCADE,
  reference_code text NOT NULL CHECK (reference_code ~ '^ENQ-[A-F0-9]{8}$'),
  source text NOT NULL CHECK (source IN ('contact', 'homepage-booking')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (kind, enquiry_id)
);

CREATE TABLE cms_private.admin_notification_reads (
  notification_id uuid NOT NULL REFERENCES cms_private.admin_notifications(id) ON DELETE CASCADE,
  admin_id uuid NOT NULL REFERENCES public.admin_profiles(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (notification_id, admin_id)
);

-- 3. Durable staff email notification outbox (zero customer PII).
CREATE TABLE cms_private.email_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE CHECK (char_length(idempotency_key) BETWEEN 1 AND 120),
  event_type text NOT NULL CHECK (event_type IN ('enquiry_received')),
  enquiry_id uuid NOT NULL REFERENCES cms_private.enquiries(id) ON DELETE CASCADE,
  reference_code text NOT NULL CHECK (reference_code ~ '^ENQ-[A-F0-9]{8}$'),
  source text NOT NULL CHECK (source IN ('contact', 'homepage-booking')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 20),
  next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_error text NULL CHECK (last_error IS NULL OR char_length(last_error) <= 240),
  provider_message_id text NULL CHECK (provider_message_id IS NULL OR char_length(provider_message_id) <= 160),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  sent_at timestamptz NULL
);

CREATE INDEX email_outbox_due_idx ON cms_private.email_outbox (next_attempt_at, created_at)
  WHERE status IN ('pending', 'failed');

ALTER TABLE cms_private.enquiry_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.admin_notification_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.email_outbox ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  cms_private.enquiry_reads,
  cms_private.admin_notifications,
  cms_private.admin_notification_reads,
  cms_private.email_outbox
FROM PUBLIC, anon, authenticated, service_role;

-- 4. Update cms_enquiry_submit_v2 to atomically enqueue PII-free notification + email outbox row.
CREATE OR REPLACE FUNCTION public.cms_enquiry_submit_v2(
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
  v_ref text;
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

  SELECT id INTO matched_enquiry_id
  FROM cms_private.enquiries
  WHERE fingerprint_hmac = p_fingerprint_hmac
    AND received_at >= cutoff - interval '10 minutes'
  ORDER BY received_at DESC, id DESC
  LIMIT 1;

  IF NOT FOUND THEN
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

    v_ref := 'ENQ-' || upper(left(matched_enquiry_id::text, 8));

    INSERT INTO cms_private.admin_notifications (kind, enquiry_id, reference_code, source)
    VALUES ('enquiry_received', matched_enquiry_id, v_ref, p_source)
    ON CONFLICT (kind, enquiry_id) DO NOTHING;

    INSERT INTO cms_private.email_outbox (idempotency_key, event_type, enquiry_id, reference_code, source)
    VALUES ('enquiry:' || matched_enquiry_id::text, 'enquiry_received', matched_enquiry_id, v_ref, p_source)
    ON CONFLICT (idempotency_key) DO NOTHING;
  END IF;

  INSERT INTO cms_private.enquiry_requests (request_id, enquiry_id)
  VALUES (p_request_id, matched_enquiry_id);

  RETURN to_jsonb('accepted'::text);
END;
$$;

-- 5. Include explicit is_read flag in cms_enquiry_list_v2.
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
  v_admin_id uuid := auth.uid();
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
    SELECT
      q.id, q.pii_ciphertext, q.pii_key_id, q.name, q.phone, q.destination,
      q.status, q.source, q.received_at,
      EXISTS (
        SELECT 1 FROM cms_private.enquiry_reads AS er
        WHERE er.enquiry_id = q.id AND er.admin_id = v_admin_id
      ) AS is_read
    FROM cms_private.enquiries AS q
    WHERE (p_status IS NULL OR q.status = p_status)
      AND (p_from IS NULL OR q.received_at >= (p_from::timestamp AT TIME ZONE 'Asia/Kolkata'))
      AND (p_to IS NULL OR q.received_at < ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'))
      AND (p_phone_hmacs IS NULL OR q.phone_hmac = ANY(p_phone_hmacs))
      AND (p_email_hmacs IS NULL OR q.email_hmac = ANY(p_email_hmacs))
    ORDER BY q.received_at DESC, q.id DESC
    LIMIT effective_limit OFFSET ((p_page - 1) * 20)
  ) AS e;
  RETURN result;
END;
$$;

-- 6. Authenticated (enquiries:read + aal2) unread counts, read toggles, notification list, and outbox status.
CREATE FUNCTION cms_rpc_private.cms_enquiry_unread_count()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_unread_enquiries integer;
  v_unread_notifications integer;
BEGIN
  PERFORM cms_private.enquiry_actor(false);

  SELECT count(*)::integer INTO v_unread_enquiries
  FROM cms_private.enquiries AS e
  WHERE NOT EXISTS (
    SELECT 1 FROM cms_private.enquiry_reads AS er
    WHERE er.enquiry_id = e.id AND er.admin_id = v_admin_id
  );

  SELECT count(*)::integer INTO v_unread_notifications
  FROM cms_private.admin_notifications AS n
  WHERE NOT EXISTS (
    SELECT 1 FROM cms_private.admin_notification_reads AS nr
    WHERE nr.notification_id = n.id AND nr.admin_id = v_admin_id
  );

  RETURN jsonb_build_object(
    'unread_enquiries', coalesce(v_unread_enquiries, 0),
    'unread_notifications', coalesce(v_unread_notifications, 0)
  );
END;
$$;

CREATE FUNCTION public.cms_enquiry_unread_count()
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_enquiry_unread_count(); $$;

CREATE FUNCTION cms_rpc_private.cms_enquiry_mark_read(p_enquiry_id uuid, p_read boolean DEFAULT true)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
BEGIN
  PERFORM cms_private.enquiry_actor(false);
  IF p_enquiry_id IS NULL OR p_read IS NULL THEN
    RAISE EXCEPTION 'Invalid enquiry selection' USING ERRCODE = '22023';
  END IF;

  IF p_read THEN
    INSERT INTO cms_private.enquiry_reads (enquiry_id, admin_id)
    SELECT p_enquiry_id, v_admin_id
    FROM cms_private.enquiries WHERE id = p_enquiry_id
    ON CONFLICT (enquiry_id, admin_id) DO NOTHING;

    INSERT INTO cms_private.admin_notification_reads (notification_id, admin_id)
    SELECT n.id, v_admin_id
    FROM cms_private.admin_notifications AS n
    WHERE n.enquiry_id = p_enquiry_id
    ON CONFLICT (notification_id, admin_id) DO NOTHING;
  ELSE
    DELETE FROM cms_private.enquiry_reads
    WHERE enquiry_id = p_enquiry_id AND admin_id = v_admin_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'is_read', p_read);
END;
$$;

CREATE FUNCTION public.cms_enquiry_mark_read(p_enquiry_id uuid, p_read boolean DEFAULT true)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_enquiry_mark_read(p_enquiry_id, p_read); $$;

CREATE FUNCTION cms_rpc_private.cms_notification_list(
  p_unread_only boolean DEFAULT false,
  p_limit integer DEFAULT 30,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_lim integer := least(greatest(coalesce(p_limit, 30), 1), 100);
  v_off integer := greatest(coalesce(p_offset, 0), 0);
  v_items jsonb;
BEGIN
  PERFORM cms_private.enquiry_actor(false);

  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY created_at DESC, id DESC), '[]'::jsonb) INTO v_items
  FROM (
    SELECT
      n.id, n.kind, n.enquiry_id, n.reference_code, n.source, n.created_at,
      e.status AS enquiry_status,
      (nr.notification_id IS NOT NULL) AS is_read,
      nr.read_at
    FROM cms_private.admin_notifications AS n
    JOIN cms_private.enquiries AS e ON e.id = n.enquiry_id
    LEFT JOIN cms_private.admin_notification_reads AS nr
      ON nr.notification_id = n.id AND nr.admin_id = v_admin_id
    WHERE (NOT coalesce(p_unread_only, false) OR nr.notification_id IS NULL)
    ORDER BY n.created_at DESC, n.id DESC
    LIMIT v_lim OFFSET v_off
  ) AS r;

  RETURN v_items;
END;
$$;

CREATE FUNCTION public.cms_notification_list(
  p_unread_only boolean DEFAULT false,
  p_limit integer DEFAULT 30,
  p_offset integer DEFAULT 0
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_notification_list(p_unread_only, p_limit, p_offset); $$;

CREATE FUNCTION cms_rpc_private.cms_notification_mark_read(p_notification_id uuid DEFAULT NULL, p_read boolean DEFAULT true)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
BEGIN
  PERFORM cms_private.enquiry_actor(false);
  IF p_read IS NULL THEN RAISE EXCEPTION 'Invalid notification state' USING ERRCODE = '22023'; END IF;

  IF p_notification_id IS NULL THEN
    IF p_read THEN
      INSERT INTO cms_private.admin_notification_reads (notification_id, admin_id)
      SELECT id, v_admin_id FROM cms_private.admin_notifications
      ON CONFLICT (notification_id, admin_id) DO NOTHING;
    ELSE
      DELETE FROM cms_private.admin_notification_reads WHERE admin_id = v_admin_id;
    END IF;
  ELSE
    IF p_read THEN
      INSERT INTO cms_private.admin_notification_reads (notification_id, admin_id)
      SELECT id, v_admin_id FROM cms_private.admin_notifications WHERE id = p_notification_id
      ON CONFLICT (notification_id, admin_id) DO NOTHING;
    ELSE
      DELETE FROM cms_private.admin_notification_reads
      WHERE notification_id = p_notification_id AND admin_id = v_admin_id;
    END IF;
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE FUNCTION public.cms_notification_mark_read(p_notification_id uuid DEFAULT NULL, p_read boolean DEFAULT true)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_notification_mark_read(p_notification_id, p_read); $$;

CREATE FUNCTION cms_rpc_private.cms_email_outbox_list(p_limit integer DEFAULT 20)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_lim integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_items jsonb;
BEGIN
  PERFORM cms_private.enquiry_actor(false);
  SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY created_at DESC, id DESC), '[]'::jsonb) INTO v_items
  FROM (
    SELECT id, event_type, enquiry_id, reference_code, source, status, attempts, max_attempts, next_attempt_at, last_error, created_at, sent_at
    FROM cms_private.email_outbox
    ORDER BY created_at DESC, id DESC
    LIMIT v_lim
  ) AS o;
  RETURN v_items;
END;
$$;

CREATE FUNCTION public.cms_email_outbox_list(p_limit integer DEFAULT 20)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_email_outbox_list(p_limit); $$;

-- 7. Service-role-only email outbox claim & completion RPCs.
CREATE FUNCTION public.cms_email_outbox_claim(p_limit integer DEFAULT 10)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_lim integer := least(greatest(coalesce(p_limit, 10), 1), 50);
  v_rows jsonb;
BEGIN
  IF coalesce(nullif(auth.jwt() ->> 'role', ''), current_setting('role', true)) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;

  WITH due AS (
    SELECT id
    FROM cms_private.email_outbox
    WHERE status IN ('pending', 'failed')
      AND attempts < max_attempts
      AND next_attempt_at <= clock_timestamp()
    ORDER BY next_attempt_at ASC, created_at ASC
    LIMIT v_lim
    FOR UPDATE SKIP LOCKED
  ),
  claimed AS (
    UPDATE cms_private.email_outbox AS o
    SET status = 'processing',
        attempts = o.attempts + 1
    FROM due
    WHERE o.id = due.id
    RETURNING o.id, o.idempotency_key, o.event_type, o.enquiry_id, o.reference_code, o.source, o.attempts, o.max_attempts, o.created_at
  )
  SELECT coalesce(jsonb_agg(to_jsonb(claimed)), '[]'::jsonb) INTO v_rows FROM claimed;

  RETURN v_rows;
END;
$$;

CREATE FUNCTION public.cms_email_outbox_complete(
  p_id uuid,
  p_status text,
  p_provider_message_id text DEFAULT NULL,
  p_error text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_attempts integer;
BEGIN
  IF coalesce(nullif(auth.jwt() ->> 'role', ''), current_setting('role', true)) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  IF p_id IS NULL OR p_status NOT IN ('sent', 'failed') THEN
    RAISE EXCEPTION 'Invalid outbox completion' USING ERRCODE = '22023';
  END IF;

  IF p_status = 'sent' THEN
    UPDATE cms_private.email_outbox
    SET status = 'sent',
        provider_message_id = left(p_provider_message_id, 160),
        last_error = NULL,
        sent_at = clock_timestamp()
    WHERE id = p_id;
  ELSE
    SELECT attempts INTO v_attempts FROM cms_private.email_outbox WHERE id = p_id;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false); END IF;
    UPDATE cms_private.email_outbox
    SET status = 'failed',
        last_error = left(coalesce(p_error, 'delivery_failed'), 240),
        next_attempt_at = clock_timestamp() + (greatest(coalesce(v_attempts, 1), 1) * interval '2 minutes')
    WHERE id = p_id;
  END IF;

  RETURN jsonb_build_object('ok', FOUND);
END;
$$;

REVOKE ALL ON FUNCTION
  cms_rpc_private.cms_enquiry_unread_count(),
  public.cms_enquiry_unread_count(),
  cms_rpc_private.cms_enquiry_mark_read(uuid, boolean),
  public.cms_enquiry_mark_read(uuid, boolean),
  cms_rpc_private.cms_notification_list(boolean, integer, integer),
  public.cms_notification_list(boolean, integer, integer),
  cms_rpc_private.cms_notification_mark_read(uuid, boolean),
  public.cms_notification_mark_read(uuid, boolean),
  cms_rpc_private.cms_email_outbox_list(integer),
  public.cms_email_outbox_list(integer),
  public.cms_email_outbox_claim(integer),
  public.cms_email_outbox_complete(uuid, text, text, text)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  cms_rpc_private.cms_enquiry_unread_count(),
  public.cms_enquiry_unread_count(),
  cms_rpc_private.cms_enquiry_mark_read(uuid, boolean),
  public.cms_enquiry_mark_read(uuid, boolean),
  cms_rpc_private.cms_notification_list(boolean, integer, integer),
  public.cms_notification_list(boolean, integer, integer),
  cms_rpc_private.cms_notification_mark_read(uuid, boolean),
  public.cms_notification_mark_read(uuid, boolean),
  cms_rpc_private.cms_email_outbox_list(integer),
  public.cms_email_outbox_list(integer)
TO authenticated;

GRANT EXECUTE ON FUNCTION
  public.cms_email_outbox_claim(integer),
  public.cms_email_outbox_complete(uuid, text, text, text)
TO service_role;
