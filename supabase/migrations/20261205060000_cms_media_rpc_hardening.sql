-- Trusted media operations. Apply after 20261205050000 in the same release.
-- The migration runner owns the transaction.
CREATE TABLE cms_private.media_upload_permits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES public.admin_profiles(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX media_upload_permits_expiry ON cms_private.media_upload_permits (expires_at);
ALTER TABLE cms_private.media_upload_permits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON cms_private.media_upload_permits FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION cms_rpc_private.cms_media(p_action text, p_id uuid, p_revision integer, p_values jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor text;
  media cms_private.content_media%ROWTYPE;
  storage cms_private.content_media_storage%ROWTYPE;
  result jsonb;
  q text := lower(coalesce(p_values->>'q', ''));
  wanted_format text := coalesce(p_values->>'format', '');
  usage_filter text := coalesce(p_values->>'usage', '');
  page_offset integer := coalesce((p_values->>'offset')::integer, 0);
BEGIN
  IF p_action = 'list' THEN
    actor := cms_private.content_actor('read');
    IF length(q) > 120 OR page_offset NOT BETWEEN 0 AND 10000 OR wanted_format NOT IN ('', 'jpg', 'png', 'webp', 'other')
       OR usage_filter NOT IN ('', 'used', 'unused') THEN
      RAISE EXCEPTION 'Invalid media filter' USING ERRCODE = '22023';
    END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC, r.id), '[]'::jsonb)
    INTO result FROM (
      SELECT m.id, m.state, m.revision, m.url, m.alt, m.width, m.height, m.created_at,
        f.filename, f.format, s.byte_size, coalesce(s.deleting, false) AS deleting,
        EXISTS (SELECT FROM cms_private.content_media_usage u WHERE u.media_id = m.id
          AND (actor <> 'viewer' OR u.state = 'published')) AS used
      FROM cms_private.content_media m
      LEFT JOIN cms_private.content_media_storage s ON s.media_id = m.id
      CROSS JOIN LATERAL (
        SELECT coalesce(s.filename, regexp_replace(split_part(m.url, '?', 1), '^.*/', '')) AS filename,
        coalesce(s.format, nullif(regexp_replace(lower(split_part(m.url, '?', 1)), '^.*\.(jpeg|jpg|png|webp)$', '\1'), lower(split_part(m.url, '?', 1))), 'other') AS format
      ) f
      WHERE (actor <> 'viewer' OR m.state = 'published')
        AND (p_id IS NULL OR m.id = p_id)
        AND (q = '' OR strpos(lower(f.filename || ' ' || m.alt || ' ' || m.asset_key || ' ' || coalesce(m.width::text, '') || ' ' || f.format), q) > 0)
        AND (wanted_format = '' OR replace(f.format, 'jpeg', 'jpg') = wanted_format)
        AND (usage_filter = '' OR (usage_filter = 'used') = EXISTS (
          SELECT FROM cms_private.content_media_usage u WHERE u.media_id = m.id AND (actor <> 'viewer' OR u.state = 'published')))
      ORDER BY m.created_at DESC, m.id LIMIT 17 OFFSET page_offset
    ) r;
    RETURN result;
  ELSIF p_action = 'usage' THEN
    actor := cms_private.content_actor('read');
    IF p_id IS NULL THEN RAISE EXCEPTION 'Media ID required' USING ERRCODE = '22023'; END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(u) - 'media_id' ORDER BY u.state, u.resource, u.record_id, u.slot), '[]'::jsonb)
    INTO result FROM cms_private.content_media_usage u JOIN cms_private.content_media m ON m.id = u.media_id
    WHERE u.media_id = p_id AND (actor <> 'viewer' OR (m.state = 'published' AND u.state = 'published'));
    RETURN result;
  ELSIF p_action IS DISTINCT FROM 'edit' THEN
    RAISE EXCEPTION 'This media action requires the server' USING ERRCODE = '42501';
  END IF;

  PERFORM cms_private.content_actor('write');
  SELECT * INTO media FROM cms_private.content_media WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR media.state <> 'draft' OR media.revision IS DISTINCT FROM p_revision THEN
    RAISE EXCEPTION 'Media missing, published, or changed' USING ERRCODE = '40001';
  END IF;
  SELECT * INTO storage FROM cms_private.content_media_storage WHERE media_id = p_id;
  IF storage.deleting THEN RAISE EXCEPTION 'Deletion pending' USING ERRCODE = '40001'; END IF;
  IF NOT coalesce(p_values ? 'alt', false) THEN
    RETURN jsonb_build_object('id', p_id, 'revision', p_revision);
  END IF;
  IF p_values->>'alt' ~ '[[:cntrl:]<>]' THEN
    RAISE EXCEPTION 'Invalid alt text' USING ERRCODE = '22023';
  END IF;
  UPDATE cms_private.content_media SET alt = p_values->>'alt', updated_by = auth.uid(),
    revision = revision + 1, updated_at = clock_timestamp() WHERE id = p_id RETURNING revision INTO p_revision;
  RETURN jsonb_build_object('id', p_id, 'revision', p_revision);
END;
$$;

GRANT EXECUTE ON FUNCTION public.cms_media(text, uuid, integer, jsonb),
  cms_rpc_private.cms_media(text, uuid, integer, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION cms_rpc_private.cms_content_save(
  p_resource text, p_id uuid, p_expected_revision integer, p_values jsonb
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  config record;
  names text;
  values_sql text;
  result jsonb;
BEGIN
  PERFORM cms_private.content_actor('write');
  IF p_resource = 'media' THEN
    RAISE EXCEPTION 'Use the authorized media workflow' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO config FROM cms_private.content_resource(p_resource);
  IF NOT FOUND OR jsonb_typeof(p_values) IS DISTINCT FROM 'object' OR pg_column_size(p_values) > 65536
     OR (p_id IS NULL) <> (p_expected_revision IS NULL)
     OR p_expected_revision < 0 THEN
    RAISE EXCEPTION 'Invalid content write' USING ERRCODE = '22023';
  END IF;
  config.fields := config.fields || ARRAY['position', 'visible'];
  IF EXISTS (SELECT FROM jsonb_object_keys(p_values) AS k(key) WHERE NOT k.key = ANY(config.fields))
    OR jsonb_typeof(p_values -> 'position') IS DISTINCT FROM 'number'
    OR jsonb_typeof(p_values -> 'visible') IS DISTINCT FROM 'boolean'
    OR EXISTS (
      SELECT FROM jsonb_each(p_values) AS v(key, value)
      JOIN pg_attribute AS a ON a.attrelid = config.relation AND a.attname = v.key
      JOIN pg_type AS t ON t.oid = a.atttypid
      JOIN pg_type AS base_type ON base_type.oid = coalesce(nullif(t.typbasetype, 0), t.oid)
      WHERE jsonb_typeof(v.value) <> 'null'
        AND (jsonb_typeof(v.value) <> CASE base_type.typcategory
          WHEN 'A' THEN 'array' WHEN 'B' THEN 'boolean' WHEN 'N' THEN 'number' ELSE 'string' END
        OR (base_type.typname = 'date' AND (v.value #>> '{}') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
        OR EXISTS (
          SELECT FROM jsonb_array_elements(CASE WHEN jsonb_typeof(v.value) = 'array'
            THEN v.value ELSE '[]'::jsonb END) AS item(value)
          WHERE jsonb_typeof(item.value) <> 'string'
        ))
    ) THEN
    RAISE EXCEPTION 'Invalid content fields' USING ERRCODE = '22023';
  END IF;

  SELECT string_agg(format('%I', field), ', ' ORDER BY ord),
         string_agg(format('input.%I', field), ', ' ORDER BY ord)
    INTO names, values_sql FROM unnest(config.fields) WITH ORDINALITY AS f(field, ord);
  IF p_id IS NULL THEN
    EXECUTE format(
      'INSERT INTO %s AS r (%s, updated_by)
       SELECT %s, $2 FROM jsonb_populate_record(NULL::%s, $1) AS input
       RETURNING to_jsonb(r) - ''updated_by''',
      config.relation, names, values_sql, config.relation
    ) INTO result USING p_values, auth.uid();
  ELSE
    EXECUTE format(
      'UPDATE %s AS r SET (%s) = (%s), updated_by = $2, updated_at = clock_timestamp(), revision = r.revision + 1
       FROM jsonb_populate_record(NULL::%s, $1) AS input
       WHERE r.id = $3 AND r.state = ''draft'' AND r.revision = $4
       RETURNING to_jsonb(r) - ''updated_by''',
      config.relation, names, values_sql, config.relation
    ) INTO result USING p_values, auth.uid(), p_id, p_expected_revision;
    IF result IS NULL THEN
      RAISE EXCEPTION 'Draft missing or changed' USING ERRCODE = '40001';
    END IF;
  END IF;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION cms_rpc_private.cms_content_delete(p_resource text, p_id uuid, p_expected_revision integer)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  config record;
  deleted_id uuid;
BEGIN
  PERFORM cms_private.content_actor('delete');
  IF p_resource = 'media' THEN
    RAISE EXCEPTION 'Use the authorized media workflow' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO config FROM cms_private.content_resource(p_resource);
  IF NOT FOUND OR p_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision < 0 THEN
    RAISE EXCEPTION 'Invalid content delete' USING ERRCODE = '22023';
  END IF;
  EXECUTE format(
    'DELETE FROM %s WHERE id = $1 AND state = ''draft'' AND revision = $2 RETURNING id', config.relation
  ) INTO deleted_id USING p_id, p_expected_revision;
  IF deleted_id IS NULL THEN
    RAISE EXCEPTION 'Draft missing or changed' USING ERRCODE = '40001';
  END IF;
END;
$$;

CREATE FUNCTION public.cms_media_server(
  p_action text, p_actor_id uuid, p_id uuid, p_revision integer, p_values jsonb, p_permit uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_role text;
  media cms_private.content_media%ROWTYPE;
  storage cms_private.content_media_storage%ROWTYPE;
  permit uuid;
BEGIN
  IF (auth.jwt()->>'role') IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'This media action requires the server' USING ERRCODE = '42501';
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('budget', 'register', 'reserve', 'finish') THEN
    RAISE EXCEPTION 'Invalid server media action' USING ERRCODE = '22023';
  END IF;
  SELECT role INTO actor_role FROM public.admin_profiles WHERE id = p_actor_id AND is_active FOR SHARE;
  IF actor_role IS NULL OR actor_role NOT IN ('editor', 'super_admin')
     OR (p_action IN ('reserve', 'finish') AND actor_role <> 'super_admin') THEN
    RAISE EXCEPTION 'Media access forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_action = 'budget' THEN
    INSERT INTO cms_private.media_upload_budget AS budget (actor_id, window_start, attempts)
    VALUES (p_actor_id, statement_timestamp(), 1)
    ON CONFLICT (actor_id) DO UPDATE SET
      window_start = CASE WHEN budget.window_start <= statement_timestamp() - interval '5 minutes'
        THEN statement_timestamp() ELSE budget.window_start END,
      attempts = CASE WHEN budget.window_start <= statement_timestamp() - interval '5 minutes'
        THEN 1 ELSE budget.attempts + 1 END
    WHERE budget.attempts < 8 OR budget.window_start <= statement_timestamp() - interval '5 minutes';
    IF NOT FOUND THEN RETURN 'false'::jsonb; END IF;
    DELETE FROM cms_private.media_upload_permits WHERE expires_at <= statement_timestamp();
    INSERT INTO cms_private.media_upload_permits (actor_id, expires_at)
    VALUES (p_actor_id, statement_timestamp() + interval '15 minutes') RETURNING id INTO permit;
    RETURN to_jsonb(permit);
  ELSIF p_action = 'register' THEN
    IF jsonb_typeof(p_values) IS DISTINCT FROM 'object' OR pg_column_size(p_values) > 8192
       OR p_values->>'url' !~ '^https://res\.cloudinary\.com/[a-z0-9_-]+/image/upload/v[0-9]+/royal-castellane/[a-f0-9-]{36}\.(jpg|png|webp)$'
       OR split_part(p_values->>'url', '/', 4) IS DISTINCT FROM (p_values->>'cloud_name')
       OR regexp_replace(p_values->>'url', '^.*/upload/v[0-9]+/', '') IS DISTINCT FROM ((p_values->>'public_id') || '.' || (p_values->>'format'))
       OR p_values->>'alt' ~ '[[:cntrl:]<>]'
       OR (p_values->>'width')::integer NOT BETWEEN 1 AND 12000 OR (p_values->>'height')::integer NOT BETWEEN 1 AND 12000
       OR (p_values->>'width')::bigint * (p_values->>'height')::bigint > 40000000 THEN
      RAISE EXCEPTION 'Invalid media registration' USING ERRCODE = '22023';
    END IF;
    DELETE FROM cms_private.media_upload_permits
    WHERE id = p_permit AND actor_id = p_actor_id AND expires_at > statement_timestamp();
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Upload permit missing, expired, or consumed' USING ERRCODE = '42501';
    END IF;
    INSERT INTO cms_private.content_media (asset_key, url, alt, width, height, updated_by)
    VALUES (split_part(p_values->>'public_id', '/', 2), p_values->>'url', p_values->>'alt', (p_values->>'width')::integer, (p_values->>'height')::integer, p_actor_id)
    RETURNING * INTO media;
    INSERT INTO cms_private.content_media_storage (media_id, provider, asset_id, public_id, cloud_name, filename, format, resource_type, byte_size)
    VALUES (media.id, 'cloudinary', p_values->>'asset_id', p_values->>'public_id', p_values->>'cloud_name', p_values->>'filename',
      p_values->>'format', 'image', (p_values->>'byte_size')::integer);
    RETURN jsonb_build_object('id', media.id, 'revision', media.revision);
  END IF;

  -- Under read committed the reference check sees writes that committed while the row lock waited.
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'Media deletion requires read committed isolation' USING ERRCODE = '25000';
  END IF;
  SELECT * INTO media FROM cms_private.content_media WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR media.state <> 'draft' OR media.revision IS DISTINCT FROM p_revision THEN
    RAISE EXCEPTION 'Media missing, published, or changed' USING ERRCODE = '40001';
  END IF;
  SELECT * INTO storage FROM cms_private.content_media_storage WHERE media_id = p_id;
  IF EXISTS (SELECT FROM cms_private.content_media_usage WHERE media_id = p_id) THEN
    RAISE EXCEPTION 'Media is referenced' USING ERRCODE = '23503';
  END IF;
  IF p_action = 'reserve' AND storage.media_id IS NOT NULL THEN
    IF NOT storage.deleting THEN
      UPDATE cms_private.content_media_storage SET deleting = true WHERE media_id = p_id;
      UPDATE cms_private.content_media SET revision = revision + 1, updated_by = p_actor_id, updated_at = clock_timestamp()
        WHERE id = p_id RETURNING revision INTO p_revision;
    END IF;
    RETURN jsonb_build_object('id', p_id, 'revision', p_revision, 'asset_id', storage.asset_id,
      'public_id', storage.public_id, 'cloud_name', storage.cloud_name, 'url', media.url);
  END IF;
  IF p_action = 'finish' AND (storage.media_id IS NULL OR NOT storage.deleting) THEN
    RAISE EXCEPTION 'Media deletion has not been reserved' USING ERRCODE = '40001';
  END IF;
  DELETE FROM cms_private.content_media_storage WHERE media_id = p_id;
  DELETE FROM cms_private.content_media WHERE id = p_id;
  RETURN jsonb_build_object('id', p_id, 'revision', p_revision, 'deleted', true);
END;
$$;

REVOKE ALL ON FUNCTION public.cms_media_server(text, uuid, uuid, integer, jsonb, uuid)
FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cms_media_server(text, uuid, uuid, integer, jsonb, uuid) TO service_role;
