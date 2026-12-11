-- Apply after the content foundation as postgres. The runner owns the transaction.
DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS enquiry migration as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE TABLE cms_private.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid UNIQUE NOT NULL,
  fingerprint bytea NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100 AND btrim(name) <> ''),
  phone text NOT NULL CHECK (phone ~ '^\+?[0-9]{7,15}$'),
  email text CHECK (char_length(email) <= 120 AND email ~ '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$'),
  destination text CHECK (char_length(destination) BETWEEN 1 AND 120 AND btrim(destination) <> ''),
  travel_date date CHECK (travel_date BETWEEN DATE '2000-01-01' AND DATE '9999-12-31'),
  travellers integer CHECK (travellers BETWEEN 1 AND 50),
  message text CHECK (char_length(message) BETWEEN 1 AND 1000 AND btrim(message) <> ''),
  source text NOT NULL CHECK (source IN ('contact', 'homepage-booking')),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'handled', 'archived')),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0)
);

CREATE TABLE cms_private.enquiry_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid UNIQUE NOT NULL,
  enquiry_id uuid NOT NULL REFERENCES cms_private.enquiries(id),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000 AND btrim(body) <> ''),
  actor_id uuid NOT NULL,
  actor_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE cms_private.enquiry_status_history (
  enquiry_id uuid NOT NULL REFERENCES cms_private.enquiries(id),
  revision integer NOT NULL CHECK (revision > 0),
  previous_status text NOT NULL CHECK (previous_status IN ('new', 'read', 'handled', 'archived')),
  status text NOT NULL CHECK (status IN ('new', 'read', 'handled', 'archived')),
  actor_id uuid NOT NULL,
  actor_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (enquiry_id, revision),
  CHECK (previous_status <> status)
);

CREATE INDEX enquiry_received ON cms_private.enquiries (received_at DESC, id DESC);
CREATE INDEX enquiry_status_received ON cms_private.enquiries (status, received_at DESC, id DESC);
CREATE INDEX enquiry_phone_received ON cms_private.enquiries (ltrim(phone, '+'), received_at DESC);
CREATE INDEX enquiry_fingerprint_received ON cms_private.enquiries (fingerprint, received_at DESC);
CREATE INDEX enquiry_notes_order ON cms_private.enquiry_notes (enquiry_id, created_at DESC, id DESC);

ALTER TABLE cms_private.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.enquiry_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.enquiry_status_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE cms_private.enquiries, cms_private.enquiry_notes, cms_private.enquiry_status_history
FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION cms_private.enquiry_keep_submission()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF ROW(NEW.id, NEW.request_id, NEW.fingerprint, NEW.name, NEW.phone, NEW.email, NEW.destination,
         NEW.travel_date, NEW.travellers, NEW.message, NEW.source, NEW.received_at)
     IS DISTINCT FROM
     ROW(OLD.id, OLD.request_id, OLD.fingerprint, OLD.name, OLD.phone, OLD.email, OLD.destination,
         OLD.travel_date, OLD.travellers, OLD.message, OLD.source, OLD.received_at) THEN
    RAISE EXCEPTION 'Customer submission is immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER enquiry_immutable_submission BEFORE UPDATE ON cms_private.enquiries
FOR EACH ROW EXECUTE FUNCTION cms_private.enquiry_keep_submission();

CREATE FUNCTION cms_private.enquiry_actor(p_write boolean)
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_role text := cms_private.content_actor(CASE WHEN p_write THEN 'write' ELSE 'read' END);
  actor_name text;
BEGIN
  IF actor_role NOT IN ('editor', 'super_admin') THEN
    RAISE EXCEPTION 'Enquiry access forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT display_name INTO actor_name FROM public.admin_profiles
    WHERE id = auth.uid() AND is_active AND role IN ('editor', 'super_admin');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Enquiry access forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN actor_name;
END;
$$;

-- Dedicated intake bridge. The service role gets EXECUTE on this function only.
CREATE FUNCTION public.cms_enquiry_submit(p_request_id uuid, p_name text, p_phone text, p_email text, p_destination text, p_travel_date date, p_travellers integer, p_message text, p_source text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  digest bytea;
  previous_digest bytea;
  cutoff timestamptz;
BEGIN
  IF p_request_id IS NULL OR p_name IS NULL OR p_phone IS NULL
     OR p_source IS NULL OR p_source NOT IN ('contact', 'homepage-booking') THEN
    RAISE EXCEPTION 'Invalid enquiry' USING ERRCODE = '22023';
  END IF;
  digest := sha256(convert_to(jsonb_build_array(
    p_name, p_phone, p_email, p_destination, p_travel_date, p_travellers, p_message, p_source
  )::text, 'UTF8'));

  -- Serialize checks and insertion across all app instances. No customer network identifiers are stored.
  PERFORM pg_advisory_xact_lock(146927172, 1);
  cutoff := clock_timestamp();
  SELECT fingerprint INTO previous_digest FROM cms_private.enquiries WHERE request_id = p_request_id;
  IF FOUND THEN
    IF previous_digest <> digest THEN
      RAISE EXCEPTION 'Enquiry request changed' USING ERRCODE = '23505';
    END IF;
    RETURN to_jsonb('accepted'::text);
  END IF;
  IF p_travel_date < (cutoff AT TIME ZONE 'Asia/Kolkata')::date THEN
    RAISE EXCEPTION 'Invalid travel date' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT FROM cms_private.enquiries
    WHERE fingerprint = digest AND received_at >= cutoff - interval '10 minutes') THEN
    RETURN to_jsonb('accepted'::text);
  END IF;
  IF (SELECT count(*) FROM cms_private.enquiries
      WHERE ltrim(phone, '+') = ltrim(p_phone, '+') AND received_at >= cutoff - interval '1 hour') >= 5
     OR (SELECT count(*) FROM cms_private.enquiries
      WHERE received_at >= cutoff - interval '1 hour') >= 120 THEN
    RETURN to_jsonb('limited'::text);
  END IF;

  INSERT INTO cms_private.enquiries
    (request_id, fingerprint, name, phone, email, destination, travel_date, travellers, message, source)
  VALUES (p_request_id, digest, p_name, p_phone, p_email, p_destination, p_travel_date, p_travellers, p_message, p_source);
  RETURN to_jsonb('accepted'::text);
END;
$$;

CREATE FUNCTION cms_rpc_private.cms_enquiry_list(p_status text, p_from date, p_to date, p_search text, p_page integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  result jsonb;
BEGIN
  PERFORM cms_private.enquiry_actor(false);
  IF p_page IS NULL OR p_page NOT BETWEEN 1 AND 10000 OR length(p_search) > 120
     OR p_status NOT IN ('new', 'read', 'handled', 'archived')
     OR p_from NOT BETWEEN DATE '2000-01-01' AND DATE '9999-12-31'
     OR p_to NOT BETWEEN DATE '2000-01-01' AND DATE '9999-12-31' OR p_from > p_to THEN
    RAISE EXCEPTION 'Invalid enquiry filter' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY received_at DESC, id DESC), '[]'::jsonb) INTO result
  FROM (
    SELECT id, name, phone, destination, status, source, received_at
    FROM cms_private.enquiries
    WHERE (p_status IS NULL OR status = p_status)
      AND (p_from IS NULL OR received_at >= (p_from::timestamp AT TIME ZONE 'Asia/Kolkata'))
      AND (p_to IS NULL OR received_at < ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'))
      AND (p_search IS NULL OR strpos(lower(concat_ws(' ', name, phone, email, destination)), lower(p_search)) > 0
        OR (p_search ~ '^\+?[0-9 ()-]+$' AND strpos(phone, regexp_replace(p_search, '[^0-9]', '', 'g')) > 0
          AND p_search ~ '[0-9]'))
    ORDER BY received_at DESC, id DESC LIMIT 21 OFFSET ((p_page - 1) * 20)
  ) AS e;
  RETURN result;
END;
$$;

CREATE FUNCTION cms_rpc_private.cms_enquiry_detail(p_id uuid, p_page integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  result jsonb;
BEGIN
  PERFORM cms_private.enquiry_actor(false);
  IF p_id IS NULL OR p_page IS NULL OR p_page NOT BETWEEN 1 AND 10000 THEN
    RAISE EXCEPTION 'Invalid enquiry selection' USING ERRCODE = '22023';
  END IF;
  SELECT to_jsonb(e) - 'request_id' - 'fingerprint' INTO result FROM cms_private.enquiries AS e WHERE e.id = p_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

  RETURN jsonb_build_object('enquiry', result, 'notes', (
    SELECT coalesce(jsonb_agg(to_jsonb(n) ORDER BY created_at DESC, id DESC), '[]'::jsonb)
    FROM (SELECT id, body, actor_name, created_at FROM cms_private.enquiry_notes WHERE enquiry_id = p_id
      ORDER BY created_at DESC, id DESC LIMIT 21 OFFSET ((p_page - 1) * 20)) AS n
  ), 'history', (
    SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY revision DESC), '[]'::jsonb)
    FROM (SELECT revision, previous_status, status, actor_name, created_at FROM cms_private.enquiry_status_history
      WHERE enquiry_id = p_id ORDER BY revision DESC LIMIT 21 OFFSET ((p_page - 1) * 20)) AS h
  ));
END;
$$;

CREATE FUNCTION cms_rpc_private.cms_enquiry_status(p_id uuid, p_revision integer, p_status text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_name text := cms_private.enquiry_actor(true);
  previous_status text;
  current_revision integer;
  changed_at timestamptz;
BEGIN
  IF p_id IS NULL OR p_revision IS NULL OR p_revision < 0
     OR p_status IS NULL OR p_status NOT IN ('new', 'read', 'handled', 'archived') THEN
    RAISE EXCEPTION 'Invalid enquiry update' USING ERRCODE = '22023';
  END IF;
  SELECT status, revision INTO previous_status, current_revision
    FROM cms_private.enquiries WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Enquiry missing' USING ERRCODE = 'P0002'; END IF;
  IF current_revision <> p_revision THEN
    RAISE EXCEPTION 'Enquiry changed' USING ERRCODE = '40001';
  END IF;
  IF previous_status = p_status THEN RETURN to_jsonb('saved'::text); END IF;
  changed_at := clock_timestamp();
  UPDATE cms_private.enquiries SET status = p_status, revision = revision + 1, updated_at = changed_at WHERE id = p_id;
  INSERT INTO cms_private.enquiry_status_history
    (enquiry_id, revision, previous_status, status, actor_id, actor_name, created_at)
  VALUES (p_id, current_revision + 1, previous_status, p_status, auth.uid(), actor_name, changed_at);
  RETURN to_jsonb('saved'::text);
END;
$$;

CREATE FUNCTION cms_rpc_private.cms_enquiry_note(p_id uuid, p_body text, p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_name text := cms_private.enquiry_actor(true);
  prior cms_private.enquiry_notes%ROWTYPE;
BEGIN
  IF p_id IS NULL OR p_request_id IS NULL OR p_body IS NULL
     OR char_length(btrim(p_body)) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Invalid enquiry note' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT FROM cms_private.enquiries WHERE id = p_id) THEN
    RAISE EXCEPTION 'Enquiry missing' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO cms_private.enquiry_notes (request_id, enquiry_id, body, actor_id, actor_name)
  VALUES (p_request_id, p_id, btrim(p_body), auth.uid(), actor_name) ON CONFLICT (request_id) DO NOTHING;
  IF NOT FOUND THEN
    SELECT * INTO prior FROM cms_private.enquiry_notes WHERE request_id = p_request_id;
    IF prior.enquiry_id IS DISTINCT FROM p_id OR prior.actor_id IS DISTINCT FROM auth.uid()
       OR prior.body IS DISTINCT FROM btrim(p_body) THEN
      RAISE EXCEPTION 'Enquiry note changed' USING ERRCODE = '23505';
    END IF;
  END IF;
  RETURN to_jsonb('saved'::text);
END;
$$;

CREATE FUNCTION public.cms_enquiry_list(p_status text, p_from date, p_to date, p_search text, p_page integer)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_enquiry_list(p_status, p_from, p_to, p_search, p_page); $$;

CREATE FUNCTION public.cms_enquiry_detail(p_id uuid, p_page integer)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_enquiry_detail(p_id, p_page); $$;

CREATE FUNCTION public.cms_enquiry_status(p_id uuid, p_revision integer, p_status text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_enquiry_status(p_id, p_revision, p_status); $$;

CREATE FUNCTION public.cms_enquiry_note(p_id uuid, p_body text, p_request_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_enquiry_note(p_id, p_body, p_request_id); $$;

REVOKE ALL ON FUNCTION cms_private.enquiry_keep_submission(), cms_private.enquiry_actor(boolean), public.cms_enquiry_submit(uuid, text, text, text, text, date, integer, text, text),
  public.cms_enquiry_list(text, date, date, text, integer),
  cms_rpc_private.cms_enquiry_list(text, date, date, text, integer),
  public.cms_enquiry_detail(uuid, integer),
  cms_rpc_private.cms_enquiry_detail(uuid, integer),
  public.cms_enquiry_status(uuid, integer, text),
  cms_rpc_private.cms_enquiry_status(uuid, integer, text),
  public.cms_enquiry_note(uuid, text, uuid),
  cms_rpc_private.cms_enquiry_note(uuid, text, uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.cms_enquiry_submit(uuid, text, text, text, text, date, integer, text, text) TO service_role;

GRANT EXECUTE ON FUNCTION
  public.cms_enquiry_list(text, date, date, text, integer),
  cms_rpc_private.cms_enquiry_list(text, date, date, text, integer),
  public.cms_enquiry_detail(uuid, integer),
  cms_rpc_private.cms_enquiry_detail(uuid, integer),
  public.cms_enquiry_status(uuid, integer, text),
  cms_rpc_private.cms_enquiry_status(uuid, integer, text),
  public.cms_enquiry_note(uuid, text, uuid),
  cms_rpc_private.cms_enquiry_note(uuid, text, uuid)
TO authenticated;
