-- The migration runner owns the transaction.
CREATE TABLE cms_private.content_media_storage (
  media_id uuid PRIMARY KEY REFERENCES cms_private.content_media(id),
  provider text NOT NULL CHECK (provider = 'cloudinary'),
  asset_id text NOT NULL UNIQUE CHECK (asset_id ~ '^[a-zA-Z0-9_-]{16,128}$'),
  public_id text NOT NULL CHECK (public_id ~ '^royal-castellane/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'),
  cloud_name text NOT NULL CHECK (cloud_name ~ '^[a-z0-9_-]{1,64}$'),
  filename text NOT NULL CHECK (length(filename) BETWEEN 1 AND 160 AND filename !~ '[[:cntrl:]/\\]'),
  format text NOT NULL CHECK (format IN ('jpg', 'png', 'webp')),
  resource_type text NOT NULL CHECK (resource_type = 'image'),
  byte_size integer NOT NULL CHECK (byte_size BETWEEN 1 AND 4194304),
  deleting boolean NOT NULL DEFAULT false,
  UNIQUE (cloud_name, public_id)
);
ALTER TABLE cms_private.content_media_storage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE cms_private.content_media_storage FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE cms_private.media_upload_budget (
  actor_id uuid PRIMARY KEY REFERENCES public.admin_profiles(id) ON DELETE CASCADE,
  window_start timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 8)
);
ALTER TABLE cms_private.media_upload_budget ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE cms_private.media_upload_budget FROM PUBLIC, anon, authenticated, service_role;

CREATE INDEX content_settings_social_media_id_idx ON cms_private.content_settings (social_media_id) WHERE social_media_id IS NOT NULL;
CREATE INDEX content_pages_hero_media_id_idx ON cms_private.content_pages (hero_media_id) WHERE hero_media_id IS NOT NULL;
CREATE INDEX content_pages_social_media_id_idx ON cms_private.content_pages (social_media_id) WHERE social_media_id IS NOT NULL;
CREATE INDEX content_section_items_media_id_idx ON cms_private.content_section_items (media_id) WHERE media_id IS NOT NULL;
CREATE INDEX content_destinations_media_id_idx ON cms_private.content_destinations (media_id) WHERE media_id IS NOT NULL;
CREATE INDEX content_destinations_social_media_id_idx ON cms_private.content_destinations (social_media_id) WHERE social_media_id IS NOT NULL;
CREATE INDEX content_leaders_image_id_idx ON cms_private.content_leaders (image_id) WHERE image_id IS NOT NULL;
CREATE INDEX content_articles_featured_media_id_idx ON cms_private.content_articles (featured_media_id) WHERE featured_media_id IS NOT NULL;
CREATE INDEX content_articles_social_media_id_idx ON cms_private.content_articles (social_media_id) WHERE social_media_id IS NOT NULL;
CREATE INDEX content_article_blocks_media_id_idx ON cms_private.content_article_blocks (media_id) WHERE media_id IS NOT NULL;

CREATE VIEW cms_private.content_media_usage AS
  SELECT social_media_id AS media_id, 'settings'::text AS resource, id AS record_id, state, 'social_media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_settings r WHERE social_media_id IS NOT NULL
  UNION ALL
  SELECT hero_media_id AS media_id, 'pages'::text AS resource, id AS record_id, state, 'hero_media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_pages r WHERE hero_media_id IS NOT NULL
  UNION ALL
  SELECT social_media_id AS media_id, 'pages'::text AS resource, id AS record_id, state, 'social_media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_pages r WHERE social_media_id IS NOT NULL
  UNION ALL
  SELECT media_id AS media_id, 'section_items'::text AS resource, id AS record_id, state, 'media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_section_items r WHERE media_id IS NOT NULL
  UNION ALL
  SELECT media_id AS media_id, 'destinations'::text AS resource, id AS record_id, state, 'media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_destinations r WHERE media_id IS NOT NULL
  UNION ALL
  SELECT social_media_id AS media_id, 'destinations'::text AS resource, id AS record_id, state, 'social_media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_destinations r WHERE social_media_id IS NOT NULL
  UNION ALL
  SELECT image_id AS media_id, 'leaders'::text AS resource, id AS record_id, state, 'image_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_leaders r WHERE image_id IS NOT NULL
  UNION ALL
  SELECT featured_media_id AS media_id, 'articles'::text AS resource, id AS record_id, state, 'featured_media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_articles r WHERE featured_media_id IS NOT NULL
  UNION ALL
  SELECT social_media_id AS media_id, 'articles'::text AS resource, id AS record_id, state, 'social_media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_articles r WHERE social_media_id IS NOT NULL
  UNION ALL
  SELECT media_id AS media_id, 'article_blocks'::text AS resource, id AS record_id, state, 'media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_article_blocks r WHERE media_id IS NOT NULL;
REVOKE ALL ON cms_private.content_media_usage FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION cms_private.check_media_reference() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp SECURITY DEFINER
AS $$
DECLARE
  field text;
  reference_id uuid;
BEGIN
  FOREACH field IN ARRAY TG_ARGV LOOP
    reference_id := (to_jsonb(NEW)->>field)::uuid;
    CONTINUE WHEN reference_id IS NULL;
    -- Serialize new references with delete reservation, including uncommitted writes.
    PERFORM 1 FROM cms_private.content_media WHERE id = reference_id FOR SHARE;
    IF NOT FOUND OR EXISTS (SELECT FROM cms_private.content_media_storage WHERE media_id = reference_id AND deleting) THEN
      RAISE EXCEPTION 'Media is unavailable' USING ERRCODE = '23503';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION cms_private.check_media_reference() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER check_media_reference BEFORE INSERT OR UPDATE OF social_media_id ON cms_private.content_settings
FOR EACH ROW EXECUTE FUNCTION cms_private.check_media_reference('social_media_id');
CREATE TRIGGER check_media_reference BEFORE INSERT OR UPDATE OF hero_media_id, social_media_id ON cms_private.content_pages
FOR EACH ROW EXECUTE FUNCTION cms_private.check_media_reference('hero_media_id', 'social_media_id');
CREATE TRIGGER check_media_reference BEFORE INSERT OR UPDATE OF media_id ON cms_private.content_section_items
FOR EACH ROW EXECUTE FUNCTION cms_private.check_media_reference('media_id');
CREATE TRIGGER check_media_reference BEFORE INSERT OR UPDATE OF media_id, social_media_id ON cms_private.content_destinations
FOR EACH ROW EXECUTE FUNCTION cms_private.check_media_reference('media_id', 'social_media_id');
CREATE TRIGGER check_media_reference BEFORE INSERT OR UPDATE OF image_id ON cms_private.content_leaders
FOR EACH ROW EXECUTE FUNCTION cms_private.check_media_reference('image_id');
CREATE TRIGGER check_media_reference BEFORE INSERT OR UPDATE OF featured_media_id, social_media_id ON cms_private.content_articles
FOR EACH ROW EXECUTE FUNCTION cms_private.check_media_reference('featured_media_id', 'social_media_id');
CREATE TRIGGER check_media_reference BEFORE INSERT OR UPDATE OF media_id ON cms_private.content_article_blocks
FOR EACH ROW EXECUTE FUNCTION cms_private.check_media_reference('media_id');

CREATE FUNCTION cms_private.protect_registered_media() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp SECURITY DEFINER
AS $$
BEGIN
  IF EXISTS (SELECT FROM cms_private.content_media_storage WHERE media_id = OLD.id)
    AND (OLD.url, OLD.asset_key, OLD.width, OLD.height, OLD.responsive_url, OLD.responsive_width)
      IS DISTINCT FROM (NEW.url, NEW.asset_key, NEW.width, NEW.height, NEW.responsive_url, NEW.responsive_width) THEN
    RAISE EXCEPTION 'Registered media identity cannot be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION cms_private.protect_registered_media() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER protect_registered_media BEFORE UPDATE ON cms_private.content_media
FOR EACH ROW EXECUTE FUNCTION cms_private.protect_registered_media();

CREATE OR REPLACE FUNCTION cms_rpc_private.cms_content_list(
  p_resource text, p_state text, p_id uuid, p_limit integer, p_offset integer
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_role text := cms_private.content_actor('read');
  config record;
  result jsonb;
BEGIN
  SELECT * INTO config FROM cms_private.content_resource(p_resource);
  IF NOT FOUND OR p_state IS NULL OR p_state NOT IN ('draft', 'published')
     OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50
     OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 10000 THEN
    RAISE EXCEPTION 'Invalid content query' USING ERRCODE = '22023';
  END IF;
  IF actor_role = 'viewer' AND p_state = 'draft' THEN
    RAISE EXCEPTION 'Draft access forbidden' USING ERRCODE = '42501';
  END IF;

  EXECUTE format(
    'SELECT coalesce(jsonb_agg(to_jsonb(r) - ''updated_by'' ORDER BY r.position, r.id), ''[]''::jsonb)
     FROM (SELECT * FROM %s AS inner_row WHERE state = $1 AND ($2 IS NULL OR id = $2)
             AND ($5 <> ''media'' OR NOT EXISTS (SELECT FROM cms_private.content_media_storage s WHERE s.media_id = inner_row.id AND s.deleting))
           ORDER BY position, id LIMIT $3 OFFSET $4) AS r',
    config.relation
  ) INTO result USING p_state, p_id, p_limit, p_offset, p_resource;
  RETURN result;
END;
$$;

CREATE FUNCTION cms_rpc_private.cms_media(p_action text, p_id uuid, p_revision integer, p_values jsonb)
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
  ELSIF p_action = 'budget' THEN
    PERFORM cms_private.content_actor('write');
    INSERT INTO cms_private.media_upload_budget AS budget (actor_id, window_start, attempts)
    VALUES (auth.uid(), statement_timestamp(), 1)
    ON CONFLICT (actor_id) DO UPDATE SET
      window_start = CASE WHEN budget.window_start <= statement_timestamp() - interval '5 minutes'
        THEN statement_timestamp() ELSE budget.window_start END,
      attempts = CASE WHEN budget.window_start <= statement_timestamp() - interval '5 minutes'
        THEN 1 ELSE budget.attempts + 1 END
    WHERE budget.attempts < 8 OR budget.window_start <= statement_timestamp() - interval '5 minutes';
    RETURN to_jsonb(FOUND);
  ELSIF p_action = 'register' THEN
    PERFORM cms_private.content_actor('write');
    IF jsonb_typeof(p_values) IS DISTINCT FROM 'object' OR pg_column_size(p_values) > 8192
       OR p_values->>'url' !~ '^https://res\.cloudinary\.com/[a-z0-9_-]+/image/upload/v[0-9]+/royal-castellane/[a-f0-9-]{36}\.(jpg|png|webp)$'
       OR split_part(p_values->>'url', '/', 4) IS DISTINCT FROM (p_values->>'cloud_name')
       OR regexp_replace(p_values->>'url', '^.*/upload/v[0-9]+/', '') IS DISTINCT FROM ((p_values->>'public_id') || '.' || (p_values->>'format'))
       OR p_values->>'alt' ~ '[[:cntrl:]<>]'
       OR (p_values->>'width')::integer NOT BETWEEN 1 AND 12000 OR (p_values->>'height')::integer NOT BETWEEN 1 AND 12000
       OR (p_values->>'width')::bigint * (p_values->>'height')::bigint > 40000000 THEN
      RAISE EXCEPTION 'Invalid media registration' USING ERRCODE = '22023';
    END IF;
    INSERT INTO cms_private.content_media (asset_key, url, alt, width, height, updated_by)
    VALUES (split_part(p_values->>'public_id', '/', 2), p_values->>'url', p_values->>'alt', (p_values->>'width')::integer, (p_values->>'height')::integer, auth.uid())
    RETURNING * INTO media;
    INSERT INTO cms_private.content_media_storage (media_id, provider, asset_id, public_id, cloud_name, filename, format, resource_type, byte_size)
    VALUES (media.id, 'cloudinary', p_values->>'asset_id', p_values->>'public_id', p_values->>'cloud_name', p_values->>'filename',
      p_values->>'format', 'image', (p_values->>'byte_size')::integer);
    RETURN jsonb_build_object('id', media.id, 'revision', media.revision);
  ELSIF p_action NOT IN ('edit', 'reserve', 'finish') OR p_action IS NULL THEN
    RAISE EXCEPTION 'Invalid media action' USING ERRCODE = '22023';
  END IF;

  PERFORM cms_private.content_actor(CASE WHEN p_action = 'edit' THEN 'write' ELSE 'delete' END);
  SELECT * INTO media FROM cms_private.content_media WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR media.state <> 'draft' OR media.revision IS DISTINCT FROM p_revision THEN
    RAISE EXCEPTION 'Media missing, published, or changed' USING ERRCODE = '40001';
  END IF;
  SELECT * INTO storage FROM cms_private.content_media_storage WHERE media_id = p_id;
  IF p_action = 'edit' THEN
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
  END IF;

  IF EXISTS (SELECT FROM cms_private.content_media_usage WHERE media_id = p_id) THEN
    RAISE EXCEPTION 'Media is referenced' USING ERRCODE = '23503';
  END IF;
  IF p_action = 'reserve' AND storage.media_id IS NOT NULL THEN
    IF NOT storage.deleting THEN
      UPDATE cms_private.content_media_storage SET deleting = true WHERE media_id = p_id;
      UPDATE cms_private.content_media SET revision = revision + 1, updated_by = auth.uid(), updated_at = clock_timestamp()
        WHERE id = p_id RETURNING revision INTO p_revision;
    END IF;
    RETURN jsonb_build_object('id', p_id, 'revision', p_revision, 'asset_id', storage.asset_id,
      'public_id', storage.public_id, 'cloud_name', storage.cloud_name, 'url', media.url);
  END IF;
  IF storage.media_id IS NOT NULL AND NOT storage.deleting THEN
    RAISE EXCEPTION 'Media deletion has not been reserved' USING ERRCODE = '40001';
  END IF;
  DELETE FROM cms_private.content_media_storage WHERE media_id = p_id;
  DELETE FROM cms_private.content_media WHERE id = p_id;
  RETURN jsonb_build_object('id', p_id, 'revision', p_revision, 'deleted', true);
END;
$$;

CREATE FUNCTION public.cms_media(p_action text, p_id uuid, p_revision integer, p_values jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_media(p_action, p_id, p_revision, p_values); $$;

REVOKE ALL ON FUNCTION public.cms_media(text, uuid, integer, jsonb),
  cms_rpc_private.cms_media(text, uuid, integer, jsonb) FROM PUBLIC, anon, authenticated, service_role;
-- The following hardening migration grants authenticated execution after restricting actions.
