-- Apply after 20261208020000_cms_enquiry_encryption.sql as postgres.
-- Implements durable PostgreSQL-backed rate limiting, durable PKCE recovery state,
-- and extended tamper-evident structured security audit logging.

DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS durable security migration as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- 1. Durable atomic rate limiting (transaction-pooler safe, no advisory locks).
CREATE TABLE cms_private.rate_limits (
  scope text NOT NULL CHECK (char_length(scope) BETWEEN 1 AND 64),
  key_hash text NOT NULL CHECK (key_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  hits integer NOT NULL CHECK (hits >= 1),
  PRIMARY KEY (scope, key_hash)
);

CREATE INDEX rate_limits_expires_idx ON cms_private.rate_limits (expires_at);

ALTER TABLE cms_private.rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE cms_private.rate_limits FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.cms_rate_limit_check(
  p_scope text,
  p_key_hash text,
  p_window_seconds integer,
  p_max_hits integer
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_hits integer;
  v_expires timestamptz;
BEGIN
  IF p_scope IS NULL OR char_length(p_scope) NOT BETWEEN 1 AND 64
     OR p_key_hash IS NULL OR p_key_hash !~ '^[a-f0-9]{64}$'
     OR p_window_seconds IS NULL OR p_window_seconds NOT BETWEEN 1 AND 86400
     OR p_max_hits IS NULL OR p_max_hits NOT BETWEEN 1 AND 100000 THEN
    RAISE EXCEPTION 'Invalid rate limit parameters' USING ERRCODE = '22023';
  END IF;

  -- Bounded cleanup of expired windows to prevent unbounded table growth.
  DELETE FROM cms_private.rate_limits
  WHERE (scope, key_hash) IN (
    SELECT scope, key_hash
    FROM cms_private.rate_limits
    WHERE expires_at <= v_now
    ORDER BY expires_at ASC
    LIMIT 100
  );

  INSERT INTO cms_private.rate_limits (scope, key_hash, window_started_at, expires_at, hits)
  VALUES (p_scope, p_key_hash, v_now, v_now + make_interval(secs => p_window_seconds), 1)
  ON CONFLICT (scope, key_hash) DO UPDATE
  SET hits = CASE
        WHEN cms_private.rate_limits.expires_at <= v_now THEN 1
        ELSE cms_private.rate_limits.hits + 1
      END,
      window_started_at = CASE
        WHEN cms_private.rate_limits.expires_at <= v_now THEN v_now
        ELSE cms_private.rate_limits.window_started_at
      END,
      expires_at = CASE
        WHEN cms_private.rate_limits.expires_at <= v_now THEN v_now + make_interval(secs => p_window_seconds)
        ELSE cms_private.rate_limits.expires_at
      END
  RETURNING hits, expires_at INTO v_hits, v_expires;

  RETURN jsonb_build_object(
    'allowed', (v_hits <= p_max_hits),
    'hits', v_hits,
    'retry_after_seconds', greatest(1, ceil(extract(epoch FROM (v_expires - v_now)))::integer)
  );
END;
$$;

-- 2. Durable PKCE recovery state & encrypted recovery grant storage.
CREATE TABLE cms_private.pkce_recovery_flows (
  flow_id uuid PRIMARY KEY,
  state text NOT NULL CHECK (state IN ('pending', 'granted')),
  verifier_digest text NOT NULL CHECK (verifier_digest ~ '^[a-f0-9]{64}$'),
  email_hmac text NOT NULL CHECK (email_hmac ~ '^[a-f0-9]{64}$'),
  grant_handle_hash text NULL CHECK (grant_handle_hash ~ '^[a-f0-9]{64}$'),
  grant_session_ciphertext jsonb NULL,
  busy boolean NOT NULL DEFAULT false,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX pkce_recovery_expires_idx ON cms_private.pkce_recovery_flows (expires_at);

ALTER TABLE cms_private.pkce_recovery_flows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE cms_private.pkce_recovery_flows FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.cms_pkce_create_flow(
  p_flow_id uuid,
  p_verifier_digest text,
  p_email_hmac text,
  p_ttl_seconds integer DEFAULT 900
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_active_count integer;
BEGIN
  IF p_flow_id IS NULL
     OR p_verifier_digest IS NULL OR p_verifier_digest !~ '^[a-f0-9]{64}$'
     OR p_email_hmac IS NULL OR p_email_hmac !~ '^[a-f0-9]{64}$'
     OR p_ttl_seconds IS NULL OR p_ttl_seconds NOT BETWEEN 60 AND 3600 THEN
    RAISE EXCEPTION 'Invalid PKCE flow' USING ERRCODE = '22023';
  END IF;

  DELETE FROM cms_private.pkce_recovery_flows
  WHERE flow_id IN (
    SELECT flow_id FROM cms_private.pkce_recovery_flows WHERE expires_at <= v_now LIMIT 100
  );

  SELECT count(*) INTO v_active_count FROM cms_private.pkce_recovery_flows WHERE expires_at > v_now;
  IF v_active_count >= 256 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'capacity');
  END IF;

  INSERT INTO cms_private.pkce_recovery_flows (flow_id, state, verifier_digest, email_hmac, expires_at)
  VALUES (p_flow_id, 'pending', p_verifier_digest, p_email_hmac, v_now + make_interval(secs => p_ttl_seconds));

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE FUNCTION public.cms_pkce_claim_callback(
  p_flow_id uuid,
  p_verifier_digest text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_row cms_private.pkce_recovery_flows%ROWTYPE;
BEGIN
  IF p_flow_id IS NULL OR p_verifier_digest IS NULL OR p_verifier_digest !~ '^[a-f0-9]{64}$' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid');
  END IF;

  SELECT * INTO v_row FROM cms_private.pkce_recovery_flows WHERE flow_id = p_flow_id FOR UPDATE;
  IF NOT FOUND OR v_row.state <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid');
  END IF;
  IF v_row.expires_at <= clock_timestamp() THEN
    DELETE FROM cms_private.pkce_recovery_flows WHERE flow_id = p_flow_id;
    RETURN jsonb_build_object('ok', false, 'reason', 'expired');
  END IF;
  IF v_row.verifier_digest IS DISTINCT FROM p_verifier_digest THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid');
  END IF;
  IF v_row.busy THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'busy');
  END IF;

  UPDATE cms_private.pkce_recovery_flows SET busy = true WHERE flow_id = p_flow_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE FUNCTION public.cms_pkce_issue_grant(
  p_flow_id uuid,
  p_grant_handle_hash text,
  p_grant_session_ciphertext jsonb,
  p_ttl_seconds integer DEFAULT 600
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF p_flow_id IS NULL
     OR p_grant_handle_hash IS NULL OR p_grant_handle_hash !~ '^[a-f0-9]{64}$'
     OR p_grant_session_ciphertext IS NULL
     OR p_ttl_seconds IS NULL OR p_ttl_seconds NOT BETWEEN 60 AND 3600 THEN
    RAISE EXCEPTION 'Invalid PKCE grant' USING ERRCODE = '22023';
  END IF;

  UPDATE cms_private.pkce_recovery_flows
  SET state = 'granted',
      grant_handle_hash = p_grant_handle_hash,
      grant_session_ciphertext = p_grant_session_ciphertext,
      busy = false,
      expires_at = clock_timestamp() + make_interval(secs => p_ttl_seconds)
  WHERE flow_id = p_flow_id AND state = 'pending' AND expires_at > clock_timestamp();

  IF NOT FOUND THEN
    DELETE FROM cms_private.pkce_recovery_flows WHERE flow_id = p_flow_id;
    RETURN jsonb_build_object('ok', false);
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE FUNCTION public.cms_pkce_check_grant(
  p_flow_id uuid,
  p_grant_handle_hash text
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF p_flow_id IS NULL OR p_grant_handle_hash IS NULL OR p_grant_handle_hash !~ '^[a-f0-9]{64}$' THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM cms_private.pkce_recovery_flows
    WHERE flow_id = p_flow_id
      AND state = 'granted'
      AND grant_handle_hash = p_grant_handle_hash
      AND expires_at > clock_timestamp()
  );
END;
$$;

CREATE FUNCTION public.cms_pkce_claim_grant(
  p_flow_id uuid,
  p_grant_handle_hash text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_row cms_private.pkce_recovery_flows%ROWTYPE;
BEGIN
  IF p_flow_id IS NULL OR p_grant_handle_hash IS NULL OR p_grant_handle_hash !~ '^[a-f0-9]{64}$' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid');
  END IF;

  SELECT * INTO v_row FROM cms_private.pkce_recovery_flows WHERE flow_id = p_flow_id FOR UPDATE;
  IF NOT FOUND OR v_row.state <> 'granted' OR v_row.grant_handle_hash IS DISTINCT FROM p_grant_handle_hash THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid');
  END IF;
  IF v_row.expires_at <= clock_timestamp() THEN
    DELETE FROM cms_private.pkce_recovery_flows WHERE flow_id = p_flow_id;
    RETURN jsonb_build_object('ok', false, 'reason', 'expired');
  END IF;
  IF v_row.busy THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'busy');
  END IF;

  UPDATE cms_private.pkce_recovery_flows SET busy = true WHERE flow_id = p_flow_id;
  RETURN jsonb_build_object('ok', true, 'session_ciphertext', v_row.grant_session_ciphertext);
END;
$$;

CREATE FUNCTION public.cms_pkce_finish_grant(
  p_flow_id uuid,
  p_consume boolean
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF p_flow_id IS NULL THEN RETURN; END IF;
  IF coalesce(p_consume, true) THEN
    DELETE FROM cms_private.pkce_recovery_flows WHERE flow_id = p_flow_id;
  ELSE
    UPDATE cms_private.pkce_recovery_flows SET busy = false WHERE flow_id = p_flow_id;
  END IF;
END;
$$;

CREATE FUNCTION public.cms_pkce_cancel_flow(
  p_flow_id uuid,
  p_digest text
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF p_flow_id IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' THEN RETURN; END IF;
  DELETE FROM cms_private.pkce_recovery_flows
  WHERE flow_id = p_flow_id
    AND ((state = 'pending' AND verifier_digest = p_digest) OR (state = 'granted' AND grant_handle_hash = p_digest));
END;
$$;

-- 3. Extend cms_private.security_audit_log with structured fields and append-only tamper protection.
ALTER TABLE cms_private.security_audit_log
  ADD COLUMN target_resource text NULL CHECK (target_resource IS NULL OR char_length(target_resource) <= 64),
  ADD COLUMN reason_code text NULL CHECK (reason_code IS NULL OR char_length(reason_code) <= 80),
  ADD COLUMN correlation_id text NULL CHECK (correlation_id IS NULL OR char_length(correlation_id) <= 80),
  ADD COLUMN source_context text NULL CHECK (source_context IS NULL OR char_length(source_context) <= 80);

CREATE FUNCTION cms_private.prevent_audit_tampering()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Security audit log is append-only' USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER security_audit_append_only
BEFORE UPDATE OR DELETE ON cms_private.security_audit_log
FOR EACH ROW EXECUTE FUNCTION cms_private.prevent_audit_tampering();

DROP FUNCTION IF EXISTS public.cms_security_audit_event(uuid, uuid, text, text);

CREATE FUNCTION public.cms_security_audit_event(
  p_actor_id uuid,
  p_target_user_id uuid,
  p_event_type text,
  p_outcome text,
  p_target_resource text DEFAULT NULL,
  p_reason_code text DEFAULT NULL,
  p_correlation_id text DEFAULT NULL,
  p_source_context text DEFAULT NULL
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
  INSERT INTO cms_private.security_audit_log (
    actor_id, target_user_id, event_type, outcome,
    target_resource, reason_code, correlation_id, source_context
  )
  VALUES (
    p_actor_id, p_target_user_id, p_event_type, p_outcome,
    left(p_target_resource, 64), left(p_reason_code, 80), left(p_correlation_id, 80), left(p_source_context, 80)
  );
END;
$$;

-- 4. Strict grants (service_role only).
REVOKE ALL ON FUNCTION
  public.cms_rate_limit_check(text, text, integer, integer),
  public.cms_pkce_create_flow(uuid, text, text, integer),
  public.cms_pkce_claim_callback(uuid, text),
  public.cms_pkce_issue_grant(uuid, text, jsonb, integer),
  public.cms_pkce_check_grant(uuid, text),
  public.cms_pkce_claim_grant(uuid, text),
  public.cms_pkce_finish_grant(uuid, boolean),
  public.cms_pkce_cancel_flow(uuid, text),
  public.cms_security_audit_event(uuid, uuid, text, text, text, text, text, text),
  cms_private.prevent_audit_tampering()
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  public.cms_rate_limit_check(text, text, integer, integer),
  public.cms_pkce_create_flow(uuid, text, text, integer),
  public.cms_pkce_claim_callback(uuid, text),
  public.cms_pkce_issue_grant(uuid, text, jsonb, integer),
  public.cms_pkce_check_grant(uuid, text),
  public.cms_pkce_claim_grant(uuid, text),
  public.cms_pkce_finish_grant(uuid, boolean),
  public.cms_pkce_cancel_flow(uuid, text),
  public.cms_security_audit_event(uuid, uuid, text, text, text, text, text, text)
TO service_role;
