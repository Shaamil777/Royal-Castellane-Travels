-- Extend CMS media storage and homepage hero pages to support managed hero videos
-- (MP4 / WebM via Cloudinary video resource_type) with draft/published promotion and
-- reference-protected deletion. Forward-only migration; do not modify previous migrations.

ALTER TABLE cms_private.content_media_storage
  DROP CONSTRAINT IF EXISTS content_media_storage_format_check,
  DROP CONSTRAINT IF EXISTS content_media_storage_resource_type_check,
  DROP CONSTRAINT IF EXISTS content_media_storage_byte_size_check,
  ADD CONSTRAINT content_media_storage_format_check
    CHECK (format IN ('jpg', 'png', 'webp', 'mp4', 'webm')),
  ADD CONSTRAINT content_media_storage_resource_type_check
    CHECK (resource_type IN ('image', 'video')),
  ADD CONSTRAINT content_media_storage_byte_size_check
    CHECK (
      (resource_type = 'image' AND format IN ('jpg', 'png', 'webp') AND byte_size BETWEEN 1 AND 4194304)
      OR (resource_type = 'video' AND format IN ('mp4', 'webm') AND byte_size BETWEEN 1 AND 52428800)
    );

ALTER TABLE cms_private.content_pages
  ADD COLUMN IF NOT EXISTS hero_video_media_id uuid REFERENCES cms_private.content_media(id),
  ADD COLUMN IF NOT EXISTS hero_video_enabled boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS content_pages_hero_video_media_id_idx
  ON cms_private.content_pages (hero_video_media_id)
  WHERE hero_video_media_id IS NOT NULL;

DROP TRIGGER IF EXISTS check_media_reference ON cms_private.content_pages;
CREATE TRIGGER check_media_reference
  BEFORE INSERT OR UPDATE OF hero_media_id, hero_video_media_id, social_media_id
  ON cms_private.content_pages
  FOR EACH ROW EXECUTE FUNCTION cms_private.check_media_reference('hero_media_id', 'hero_video_media_id', 'social_media_id');

CREATE OR REPLACE VIEW cms_private.content_media_usage AS
  SELECT social_media_id AS media_id, 'settings'::text AS resource, id AS record_id, state, 'social_media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_settings r WHERE social_media_id IS NOT NULL
  UNION ALL
  SELECT hero_media_id AS media_id, 'pages'::text AS resource, id AS record_id, state, 'hero_media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_pages r WHERE hero_media_id IS NOT NULL
  UNION ALL
  SELECT hero_video_media_id AS media_id, 'pages'::text AS resource, id AS record_id, state, 'hero_video_media_id'::text AS slot, coalesce(to_jsonb(r)->>'title', to_jsonb(r)->>'label', to_jsonb(r)->>'name', to_jsonb(r)->>'page_key', to_jsonb(r)->>'section_key', id::text) AS label FROM cms_private.content_pages r WHERE hero_video_media_id IS NOT NULL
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

CREATE OR REPLACE FUNCTION cms_private.content_resource(p_resource text)
RETURNS TABLE (relation regclass, fields text[])
LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp
AS $$
  SELECT config.relation::regclass, config.fields
  FROM (VALUES
    ('media', 'cms_private.content_media', ARRAY['asset_key', 'url', 'alt', 'width', 'height', 'focal_x', 'focal_y', 'responsive_url', 'responsive_width']),
    ('settings', 'cms_private.content_settings', ARRAY['singleton', 'name', 'short_name', 'tagline', 'location', 'category', 'address', 'email', 'whatsapp_number', 'whatsapp_greeting', 'google_rating', 'google_review_count', 'google_reviews_url', 'seo_title', 'seo_description', 'canonical_url', 'social_media_id']),
    ('phones', 'cms_private.content_phones', ARRAY['phone_key', 'label', 'number', 'display', 'is_primary']),
    ('navigation', 'cms_private.content_navigation', ARRAY['placement', 'item_key', 'label', 'href', 'footer_label']),
    ('pages', 'cms_private.content_pages', ARRAY['page_key', 'title', 'hero_media_id', 'hero_video_media_id', 'hero_video_enabled', 'seo_title', 'seo_description', 'canonical_url', 'social_media_id']),
    ('sections', 'cms_private.content_sections', ARRAY['page_id', 'section_key', 'eyebrow', 'heading', 'subheading', 'body', 'cta_label', 'cta_href', 'secondary_label', 'secondary_href']),
    ('section_items', 'cms_private.content_section_items', ARRAY['section_id', 'item_key', 'label', 'body', 'href', 'media_id']),
    ('destinations', 'cms_private.content_destinations', ARRAY['slug', 'name', 'description', 'region', 'featured', 'media_id', 'image_alt', 'href', 'seo_title', 'seo_description', 'canonical_url', 'social_media_id']),
    ('leaders', 'cms_private.content_leaders', ARRAY['slug', 'name', 'designation', 'image_id', 'image_alt', 'short_description', 'biography']),
    ('categories', 'cms_private.content_categories', ARRAY['slug', 'label']),
    ('articles', 'cms_private.content_articles', ARRAY['slug', 'title', 'excerpt', 'category_id', 'featured_media_id', 'author_name', 'author_role', 'reading_time', 'featured', 'published_on', 'updated_on', 'seo_title', 'seo_description', 'canonical_url', 'social_media_id']),
    ('article_blocks', 'cms_private.content_article_blocks', ARRAY['article_id', 'kind', 'heading_level', 'body', 'media_id', 'caption', 'image_alt', 'image_width', 'image_height', 'list_style', 'items'])
  ) AS config(resource, relation, fields)
  WHERE config.resource = p_resource;
$$;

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
  wanted_state text := coalesce(p_values->>'state', '');
  page_offset integer := coalesce((p_values->>'offset')::integer, 0);
  has_alt boolean;
  has_fx boolean;
  has_fy boolean;
  next_fx integer;
  next_fy integer;
BEGIN
  IF p_action = 'list' THEN
    actor := cms_private.content_actor('read');
    IF length(q) > 120 OR page_offset NOT BETWEEN 0 AND 10000
       OR wanted_format NOT IN ('', 'jpg', 'png', 'webp', 'mp4', 'webm', 'other')
       OR usage_filter NOT IN ('', 'used', 'unused')
       OR wanted_state NOT IN ('', 'draft', 'published') THEN
      RAISE EXCEPTION 'Invalid media filter' USING ERRCODE = '22023';
    END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC, r.id), '[]'::jsonb)
    INTO result FROM (
      SELECT m.id, m.state, m.revision, m.url, m.alt, m.width, m.height,
        m.focal_x, m.focal_y, m.responsive_url, m.responsive_width,
        m.created_at, f.filename, f.format,
        coalesce(s.resource_type, CASE WHEN f.format IN ('mp4', 'webm') THEN 'video' ELSE 'image' END) AS resource_type,
        s.byte_size,
        coalesce(s.deleting, false) AS deleting,
        EXISTS (SELECT FROM cms_private.content_media_usage u WHERE u.media_id = m.id
          AND (actor <> 'viewer' OR u.state = 'published')) AS used
      FROM cms_private.content_media m
      LEFT JOIN cms_private.content_media_storage s ON s.media_id = m.id
      CROSS JOIN LATERAL (
        SELECT coalesce(s.filename, regexp_replace(split_part(m.url, '?', 1), '^.*/', '')) AS filename,
        coalesce(s.format, nullif(regexp_replace(lower(split_part(m.url, '?', 1)), '^.*\.(jpeg|jpg|png|webp|mp4|webm)$', '\1'), lower(split_part(m.url, '?', 1))), 'other') AS format
      ) f
      WHERE (actor <> 'viewer' OR m.state = 'published')
        AND (wanted_state = '' OR m.state = wanted_state)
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

  has_alt := coalesce(p_values ? 'alt', false);
  has_fx := coalesce(p_values ? 'focal_x', false);
  has_fy := coalesce(p_values ? 'focal_y', false);
  IF has_fx <> has_fy THEN
    RAISE EXCEPTION 'Invalid focal coordinates' USING ERRCODE = '22023';
  END IF;
  IF has_fx THEN
    IF p_values->'focal_x' = 'null'::jsonb AND p_values->'focal_y' = 'null'::jsonb THEN
      next_fx := NULL;
      next_fy := NULL;
    ELSIF jsonb_typeof(p_values->'focal_x') = 'number'
      AND jsonb_typeof(p_values->'focal_y') = 'number'
      AND (p_values->>'focal_x') ~ '^(100|[1-9]?[0-9])$'
      AND (p_values->>'focal_y') ~ '^(100|[1-9]?[0-9])$' THEN
      next_fx := (p_values->>'focal_x')::integer;
      next_fy := (p_values->>'focal_y')::integer;
    ELSE
      RAISE EXCEPTION 'Invalid focal coordinates' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF NOT has_alt AND NOT has_fx THEN
    RETURN jsonb_build_object('id', p_id, 'revision', p_revision);
  END IF;
  IF has_alt AND (p_values->>'alt' IS NULL OR length(trim(p_values->>'alt')) = 0 OR length(p_values->>'alt') > 1000 OR p_values->>'alt' ~ '[[:cntrl:]<>]') THEN
    RAISE EXCEPTION 'Invalid alt text' USING ERRCODE = '22023';
  END IF;

  UPDATE cms_private.content_media
  SET
    alt = CASE WHEN has_alt THEN p_values->>'alt' ELSE alt END,
    focal_x = CASE WHEN has_fx THEN next_fx ELSE focal_x END,
    focal_y = CASE WHEN has_fx THEN next_fy ELSE focal_y END,
    updated_by = auth.uid(),
    revision = revision + 1,
    updated_at = clock_timestamp()
  WHERE id = p_id
  RETURNING revision INTO p_revision;

  RETURN jsonb_build_object('id', p_id, 'revision', p_revision);
END;
$$;

CREATE OR REPLACE FUNCTION public.cms_media_server(
  p_action text, p_actor_id uuid, p_id uuid, p_revision integer, p_values jsonb, p_permit uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_role text;
  media cms_private.content_media%ROWTYPE;
  storage cms_private.content_media_storage%ROWTYPE;
  permit uuid;
  v_resource_type text;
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
    v_resource_type := coalesce(nullif(p_values->>'resource_type', ''), 'image');
    IF jsonb_typeof(p_values) IS DISTINCT FROM 'object' OR pg_column_size(p_values) > 8192
       OR v_resource_type NOT IN ('image', 'video')
       OR (v_resource_type = 'image' AND p_values->>'url' !~ '^https://res\.cloudinary\.com/[a-z0-9_-]+/image/upload/v[0-9]+/royal-castellane/[a-f0-9-]{36}\.(jpg|png|webp)$')
       OR (v_resource_type = 'video' AND p_values->>'url' !~ '^https://res\.cloudinary\.com/[a-z0-9_-]+/video/upload/v[0-9]+/royal-castellane/[a-f0-9-]{36}\.(mp4|webm)$')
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
      p_values->>'format', v_resource_type, (p_values->>'byte_size')::integer);
    RETURN jsonb_build_object('id', media.id, 'revision', media.revision);
  END IF;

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
      'public_id', storage.public_id, 'cloud_name', storage.cloud_name, 'url', media.url, 'resource_type', storage.resource_type);
  END IF;
  IF p_action = 'finish' AND (storage.media_id IS NULL OR NOT storage.deleting) THEN
    RAISE EXCEPTION 'Media deletion has not been reserved' USING ERRCODE = '40001';
  END IF;
  DELETE FROM cms_private.content_media_storage WHERE media_id = p_id;
  DELETE FROM cms_private.content_media WHERE id = p_id;
  RETURN jsonb_build_object('id', p_id, 'revision', p_revision, 'deleted', true);
END;
$$;

CREATE OR REPLACE FUNCTION cms_private.promote_drafts(
  p_actor_id uuid,
  p_drafts jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_item jsonb;
  v_res text;
  v_id uuid;
  v_rev integer;
  v_id_map jsonb := '{}'::jsonb;
  v_in_place_ids uuid[] := ARRAY[]::uuid[];
  v_promoted_article_ids uuid[] := ARRAY[]::uuid[];
  v_pub_id uuid;
  v_parent_id uuid;
  v_media1 uuid;
  v_media2 uuid;
  v_media3 uuid;
  v_cat_id uuid;
  v_m cms_private.content_media%ROWTYPE;
  v_s cms_private.content_settings%ROWTYPE;
  v_ph cms_private.content_phones%ROWTYPE;
  v_n cms_private.content_navigation%ROWTYPE;
  v_p cms_private.content_pages%ROWTYPE;
  v_sec cms_private.content_sections%ROWTYPE;
  v_si cms_private.content_section_items%ROWTYPE;
  v_d cms_private.content_destinations%ROWTYPE;
  v_l cms_private.content_leaders%ROWTYPE;
  v_c cms_private.content_categories%ROWTYPE;
  v_a cms_private.content_articles%ROWTYPE;
  v_ab cms_private.content_article_blocks%ROWTYPE;
BEGIN
  IF p_drafts IS NULL OR jsonb_typeof(p_drafts) <> 'array' OR jsonb_array_length(p_drafts) = 0 THEN
    RETURN jsonb_build_object('promoted', 0);
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) LOOP
    v_res := v_item ->> 'resource';
    v_id := (v_item ->> 'id')::uuid;
    v_rev := (v_item ->> 'expected_revision')::integer;

    IF v_res IS NULL OR v_id IS NULL OR v_rev IS NULL THEN
      RAISE EXCEPTION 'Invalid draft promotion entry' USING ERRCODE = '22023';
    END IF;

    CASE v_res
      WHEN 'media' THEN
        PERFORM 1 FROM cms_private.content_media WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'settings' THEN
        PERFORM 1 FROM cms_private.content_settings WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'phones' THEN
        PERFORM 1 FROM cms_private.content_phones WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'navigation' THEN
        PERFORM 1 FROM cms_private.content_navigation WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'pages' THEN
        PERFORM 1 FROM cms_private.content_pages WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'sections' THEN
        PERFORM 1 FROM cms_private.content_sections WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'section_items' THEN
        PERFORM 1 FROM cms_private.content_section_items WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'destinations' THEN
        PERFORM 1 FROM cms_private.content_destinations WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'leaders' THEN
        PERFORM 1 FROM cms_private.content_leaders WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'categories' THEN
        PERFORM 1 FROM cms_private.content_categories WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'articles' THEN
        PERFORM 1 FROM cms_private.content_articles WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      WHEN 'article_blocks' THEN
        PERFORM 1 FROM cms_private.content_article_blocks WHERE id = v_id AND state = 'draft' AND revision = v_rev FOR UPDATE;
      ELSE
        RAISE EXCEPTION 'Unsupported draft resource: %', v_res USING ERRCODE = '22023';
    END CASE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Draft % (%) changed or is no longer a draft', v_res, v_id USING ERRCODE = '40001';
    END IF;
  END LOOP;

  -- 2.1 media
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'media' LOOP
    SELECT * INTO v_m FROM cms_private.content_media WHERE id = (v_item ->> 'id')::uuid;
    SELECT id INTO v_pub_id FROM cms_private.content_media WHERE state = 'published' AND asset_key = v_m.asset_key;
    IF v_pub_id IS NOT NULL THEN
      UPDATE cms_private.content_media
      SET position = v_m.position, visible = v_m.visible, revision = revision + 1,
          updated_at = now(), updated_by = p_actor_id,
          alt = v_m.alt, focal_x = v_m.focal_x, focal_y = v_m.focal_y
      WHERE id = v_pub_id;
      v_id_map := jsonb_set(v_id_map, ARRAY[v_m.id::text], to_jsonb(v_pub_id::text));
    ELSE
      UPDATE cms_private.content_media
      SET state = 'published', revision = revision + 1, updated_at = now(), updated_by = p_actor_id
      WHERE id = v_m.id;
      v_id_map := jsonb_set(v_id_map, ARRAY[v_m.id::text], to_jsonb(v_m.id::text));
      v_in_place_ids := array_append(v_in_place_ids, v_m.id);
    END IF;
  END LOOP;

  -- 2.2 settings
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'settings' LOOP
    SELECT * INTO v_s FROM cms_private.content_settings WHERE id = (v_item ->> 'id')::uuid;
    v_media1 := coalesce((v_id_map ->> v_s.social_media_id::text)::uuid, v_s.social_media_id);
    INSERT INTO cms_private.content_settings (
      state, position, visible, revision, updated_by, singleton, name, short_name, tagline,
      location, category, address, email, whatsapp_number, whatsapp_greeting, google_rating,
      google_review_count, google_reviews_url, seo_title, seo_description, canonical_url, social_media_id
    ) VALUES (
      'published', v_s.position, v_s.visible, 0, p_actor_id, v_s.singleton, v_s.name, v_s.short_name, v_s.tagline,
      v_s.location, v_s.category, v_s.address, v_s.email, v_s.whatsapp_number, v_s.whatsapp_greeting, v_s.google_rating,
      v_s.google_review_count, v_s.google_reviews_url, v_s.seo_title, v_s.seo_description, v_s.canonical_url, v_media1
    )
    ON CONFLICT (state, singleton) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_settings.revision + 1, updated_at = now(), updated_by = p_actor_id,
      name = EXCLUDED.name, short_name = EXCLUDED.short_name, tagline = EXCLUDED.tagline,
      location = EXCLUDED.location, category = EXCLUDED.category, address = EXCLUDED.address,
      email = EXCLUDED.email, whatsapp_number = EXCLUDED.whatsapp_number, whatsapp_greeting = EXCLUDED.whatsapp_greeting,
      google_rating = EXCLUDED.google_rating, google_review_count = EXCLUDED.google_review_count,
      google_reviews_url = EXCLUDED.google_reviews_url, seo_title = EXCLUDED.seo_title,
      seo_description = EXCLUDED.seo_description, canonical_url = EXCLUDED.canonical_url,
      social_media_id = EXCLUDED.social_media_id;
  END LOOP;

  -- 2.3 phones
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'phones' LOOP
    SELECT * INTO v_ph FROM cms_private.content_phones WHERE id = (v_item ->> 'id')::uuid;
    IF v_ph.is_primary THEN
      UPDATE cms_private.content_phones SET is_primary = false, revision = revision + 1
      WHERE state = 'published' AND is_primary AND phone_key <> v_ph.phone_key;
    END IF;
    INSERT INTO cms_private.content_phones (
      state, position, visible, revision, updated_by, phone_key, label, number, display, is_primary
    ) VALUES (
      'published', v_ph.position, v_ph.visible, 0, p_actor_id, v_ph.phone_key, v_ph.label, v_ph.number, v_ph.display, v_ph.is_primary
    )
    ON CONFLICT (state, phone_key) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_phones.revision + 1, updated_at = now(), updated_by = p_actor_id,
      label = EXCLUDED.label, number = EXCLUDED.number, display = EXCLUDED.display, is_primary = EXCLUDED.is_primary;
  END LOOP;

  -- 2.4 navigation
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'navigation' LOOP
    SELECT * INTO v_n FROM cms_private.content_navigation WHERE id = (v_item ->> 'id')::uuid;
    INSERT INTO cms_private.content_navigation (
      state, position, visible, revision, updated_by, placement, item_key, label, href, footer_label
    ) VALUES (
      'published', v_n.position, v_n.visible, 0, p_actor_id, v_n.placement, v_n.item_key, v_n.label, v_n.href, v_n.footer_label
    )
    ON CONFLICT (state, placement, item_key) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_navigation.revision + 1, updated_at = now(), updated_by = p_actor_id,
      label = EXCLUDED.label, href = EXCLUDED.href, footer_label = EXCLUDED.footer_label;
  END LOOP;

  -- 2.5 pages (includes hero_video_media_id and hero_video_enabled)
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'pages' LOOP
    SELECT * INTO v_p FROM cms_private.content_pages WHERE id = (v_item ->> 'id')::uuid;
    v_media1 := coalesce((v_id_map ->> v_p.hero_media_id::text)::uuid, v_p.hero_media_id);
    v_media2 := coalesce((v_id_map ->> v_p.social_media_id::text)::uuid, v_p.social_media_id);
    v_media3 := coalesce((v_id_map ->> v_p.hero_video_media_id::text)::uuid, v_p.hero_video_media_id);
    INSERT INTO cms_private.content_pages (
      state, position, visible, revision, updated_by, page_key, title,
      hero_media_id, hero_video_media_id, hero_video_enabled,
      seo_title, seo_description, canonical_url, social_media_id
    ) VALUES (
      'published', v_p.position, v_p.visible, 0, p_actor_id, v_p.page_key, v_p.title,
      v_media1, v_media3, v_p.hero_video_enabled,
      v_p.seo_title, v_p.seo_description, v_p.canonical_url, v_media2
    )
    ON CONFLICT (state, page_key) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_pages.revision + 1, updated_at = now(), updated_by = p_actor_id,
      title = EXCLUDED.title, hero_media_id = EXCLUDED.hero_media_id,
      hero_video_media_id = EXCLUDED.hero_video_media_id,
      hero_video_enabled = EXCLUDED.hero_video_enabled,
      seo_title = EXCLUDED.seo_title, seo_description = EXCLUDED.seo_description,
      canonical_url = EXCLUDED.canonical_url, social_media_id = EXCLUDED.social_media_id
    RETURNING id INTO v_pub_id;
    v_id_map := jsonb_set(v_id_map, ARRAY[v_p.id::text], to_jsonb(v_pub_id::text));
  END LOOP;

  -- 2.6 sections
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'sections' LOOP
    SELECT * INTO v_sec FROM cms_private.content_sections WHERE id = (v_item ->> 'id')::uuid;
    v_parent_id := (v_id_map ->> v_sec.page_id::text)::uuid;
    IF v_parent_id IS NULL THEN
      SELECT pub.id INTO v_parent_id
      FROM cms_private.content_pages AS pub
      JOIN cms_private.content_pages AS drf ON drf.page_key = pub.page_key
      WHERE drf.id = v_sec.page_id AND pub.state = 'published';
    END IF;
    v_parent_id := coalesce(v_parent_id, v_sec.page_id);
    INSERT INTO cms_private.content_sections (
      state, position, visible, revision, updated_by, page_id, section_key,
      eyebrow, heading, subheading, body, cta_label, cta_href, secondary_label, secondary_href
    ) VALUES (
      'published', v_sec.position, v_sec.visible, 0, p_actor_id, v_parent_id, v_sec.section_key,
      v_sec.eyebrow, v_sec.heading, v_sec.subheading, v_sec.body, v_sec.cta_label, v_sec.cta_href,
      v_sec.secondary_label, v_sec.secondary_href
    )
    ON CONFLICT (page_id, section_key) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_sections.revision + 1, updated_at = now(), updated_by = p_actor_id,
      eyebrow = EXCLUDED.eyebrow, heading = EXCLUDED.heading, subheading = EXCLUDED.subheading,
      body = EXCLUDED.body, cta_label = EXCLUDED.cta_label, cta_href = EXCLUDED.cta_href,
      secondary_label = EXCLUDED.secondary_label, secondary_href = EXCLUDED.secondary_href
    RETURNING id INTO v_pub_id;
    v_id_map := jsonb_set(v_id_map, ARRAY[v_sec.id::text], to_jsonb(v_pub_id::text));
  END LOOP;

  -- 2.7 section_items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'section_items' LOOP
    SELECT * INTO v_si FROM cms_private.content_section_items WHERE id = (v_item ->> 'id')::uuid;
    v_parent_id := (v_id_map ->> v_si.section_id::text)::uuid;
    IF v_parent_id IS NULL THEN
      SELECT pub.id INTO v_parent_id
      FROM cms_private.content_sections AS pub
      JOIN cms_private.content_sections AS drf ON drf.section_key = pub.section_key
      JOIN cms_private.content_pages AS pub_p ON pub_p.id = pub.page_id AND pub_p.state = 'published'
      JOIN cms_private.content_pages AS drf_p ON drf_p.id = drf.page_id AND drf_p.page_key = pub_p.page_key
      WHERE drf.id = v_si.section_id AND pub.state = 'published';
    END IF;
    v_parent_id := coalesce(v_parent_id, v_si.section_id);
    v_media1 := coalesce((v_id_map ->> v_si.media_id::text)::uuid, v_si.media_id);
    INSERT INTO cms_private.content_section_items (
      state, position, visible, revision, updated_by, section_id, item_key, label, body, href, media_id
    ) VALUES (
      'published', v_si.position, v_si.visible, 0, p_actor_id, v_parent_id, v_si.item_key,
      v_si.label, v_si.body, v_si.href, v_media1
    )
    ON CONFLICT (section_id, item_key) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_section_items.revision + 1, updated_at = now(), updated_by = p_actor_id,
      label = EXCLUDED.label, body = EXCLUDED.body, href = EXCLUDED.href, media_id = EXCLUDED.media_id;
  END LOOP;

  -- 2.8 destinations
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'destinations' LOOP
    SELECT * INTO v_d FROM cms_private.content_destinations WHERE id = (v_item ->> 'id')::uuid;
    v_media1 := coalesce((v_id_map ->> v_d.media_id::text)::uuid, v_d.media_id);
    v_media2 := coalesce((v_id_map ->> v_d.social_media_id::text)::uuid, v_d.social_media_id);
    INSERT INTO cms_private.content_destinations (
      state, position, visible, revision, updated_by, slug, name, description,
      media_id, href, seo_title, seo_description, canonical_url, social_media_id,
      region, featured, image_alt
    ) VALUES (
      'published', v_d.position, v_d.visible, 0, p_actor_id, v_d.slug, v_d.name, v_d.description,
      v_media1, v_d.href, v_d.seo_title, v_d.seo_description, v_d.canonical_url, v_media2,
      v_d.region, v_d.featured, v_d.image_alt
    )
    ON CONFLICT (state, slug) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_destinations.revision + 1, updated_at = now(), updated_by = p_actor_id,
      name = EXCLUDED.name, description = EXCLUDED.description, media_id = EXCLUDED.media_id,
      href = EXCLUDED.href, seo_title = EXCLUDED.seo_title, seo_description = EXCLUDED.seo_description,
      canonical_url = EXCLUDED.canonical_url, social_media_id = EXCLUDED.social_media_id,
      region = EXCLUDED.region, featured = EXCLUDED.featured, image_alt = EXCLUDED.image_alt;
  END LOOP;

  -- 2.9 leaders
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'leaders' LOOP
    SELECT * INTO v_l FROM cms_private.content_leaders WHERE id = (v_item ->> 'id')::uuid;
    v_media1 := coalesce((v_id_map ->> v_l.image_id::text)::uuid, v_l.image_id);
    INSERT INTO cms_private.content_leaders (
      state, position, visible, revision, updated_by, slug, name, designation,
      image_id, short_description, biography, image_alt
    ) VALUES (
      'published', v_l.position, v_l.visible, 0, p_actor_id, v_l.slug, v_l.name, v_l.designation,
      v_media1, v_l.short_description, v_l.biography, v_l.image_alt
    )
    ON CONFLICT (state, slug) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_leaders.revision + 1, updated_at = now(), updated_by = p_actor_id,
      designation = EXCLUDED.designation, image_id = EXCLUDED.image_id,
      short_description = EXCLUDED.short_description, biography = EXCLUDED.biography,
      image_alt = EXCLUDED.image_alt;
  END LOOP;

  -- 2.10 categories
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'categories' LOOP
    SELECT * INTO v_c FROM cms_private.content_categories WHERE id = (v_item ->> 'id')::uuid;
    INSERT INTO cms_private.content_categories (
      state, position, visible, revision, updated_by, slug, label
    ) VALUES (
      'published', v_c.position, v_c.visible, 0, p_actor_id, v_c.slug, v_c.label
    )
    ON CONFLICT (state, slug) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_categories.revision + 1, updated_at = now(), updated_by = p_actor_id,
      label = EXCLUDED.label
    RETURNING id INTO v_pub_id;
    v_id_map := jsonb_set(v_id_map, ARRAY[v_c.id::text], to_jsonb(v_pub_id::text));
  END LOOP;

  -- 2.11 articles
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'articles' LOOP
    SELECT * INTO v_a FROM cms_private.content_articles WHERE id = (v_item ->> 'id')::uuid;
    v_cat_id := coalesce((v_id_map ->> v_a.category_id::text)::uuid, v_a.category_id);
    v_media1 := coalesce((v_id_map ->> v_a.featured_media_id::text)::uuid, v_a.featured_media_id);
    v_media2 := coalesce((v_id_map ->> v_a.social_media_id::text)::uuid, v_a.social_media_id);
    INSERT INTO cms_private.content_articles (
      state, position, visible, revision, updated_by, slug, title, excerpt, category_id,
      featured_media_id, author_name, author_role, reading_time, featured, published_on, updated_on,
      seo_title, seo_description, canonical_url, social_media_id
    ) VALUES (
      'published', v_a.position, v_a.visible, 0, p_actor_id, v_a.slug, v_a.title, v_a.excerpt, v_cat_id,
      v_media1, v_a.author_name, v_a.author_role, v_a.reading_time, v_a.featured, v_a.published_on, v_a.updated_on,
      v_a.seo_title, v_a.seo_description, v_a.canonical_url, v_media2
    )
    ON CONFLICT (state, slug) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_articles.revision + 1, updated_at = now(), updated_by = p_actor_id,
      title = EXCLUDED.title, excerpt = EXCLUDED.excerpt, category_id = EXCLUDED.category_id,
      featured_media_id = EXCLUDED.featured_media_id, author_name = EXCLUDED.author_name,
      author_role = EXCLUDED.author_role, reading_time = EXCLUDED.reading_time, featured = EXCLUDED.featured,
      published_on = EXCLUDED.published_on, updated_on = EXCLUDED.updated_on,
      seo_title = EXCLUDED.seo_title, seo_description = EXCLUDED.seo_description,
      canonical_url = EXCLUDED.canonical_url, social_media_id = EXCLUDED.social_media_id
    RETURNING id INTO v_pub_id;
    v_id_map := jsonb_set(v_id_map, ARRAY[v_a.id::text], to_jsonb(v_pub_id::text));
    v_promoted_article_ids := array_append(v_promoted_article_ids, v_pub_id);
  END LOOP;

  IF cardinality(v_promoted_article_ids) > 0 THEN
    DELETE FROM cms_private.content_article_blocks
    WHERE state = 'published' AND article_id = ANY(v_promoted_article_ids);
  END IF;

  -- 2.12 article_blocks
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'article_blocks' LOOP
    SELECT * INTO v_ab FROM cms_private.content_article_blocks WHERE id = (v_item ->> 'id')::uuid;
    v_parent_id := (v_id_map ->> v_ab.article_id::text)::uuid;
    IF v_parent_id IS NULL THEN
      SELECT pub.id INTO v_parent_id
      FROM cms_private.content_articles AS pub
      JOIN cms_private.content_articles AS drf ON drf.slug = pub.slug
      WHERE drf.id = v_ab.article_id AND pub.state = 'published';
    END IF;
    v_parent_id := coalesce(v_parent_id, v_ab.article_id);
    v_media1 := coalesce((v_id_map ->> v_ab.media_id::text)::uuid, v_ab.media_id);
    INSERT INTO cms_private.content_article_blocks (
      state, position, visible, revision, updated_by, article_id, kind, heading_level,
      body, media_id, caption, list_style, items, image_alt, image_width, image_height
    ) VALUES (
      'published', v_ab.position, v_ab.visible, 0, p_actor_id, v_parent_id, v_ab.kind, v_ab.heading_level,
      v_ab.body, v_media1, v_ab.caption, v_ab.list_style, v_ab.items, v_ab.image_alt, v_ab.image_width, v_ab.image_height
    );
  END LOOP;

  -- Pass 3: Delete promoted draft rows in child-first order (preserving in-place media).
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'article_blocks' LOOP
    DELETE FROM cms_private.content_article_blocks WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'articles' LOOP
    DELETE FROM cms_private.content_articles WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'categories' LOOP
    DELETE FROM cms_private.content_categories WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'leaders' LOOP
    DELETE FROM cms_private.content_leaders WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'destinations' LOOP
    DELETE FROM cms_private.content_destinations WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'section_items' LOOP
    DELETE FROM cms_private.content_section_items WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'sections' LOOP
    DELETE FROM cms_private.content_sections WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'pages' LOOP
    DELETE FROM cms_private.content_pages WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'navigation' LOOP
    DELETE FROM cms_private.content_navigation WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'phones' LOOP
    DELETE FROM cms_private.content_phones WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'settings' LOOP
    DELETE FROM cms_private.content_settings WHERE id = (v_item ->> 'id')::uuid AND state = 'draft';
  END LOOP;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'media' LOOP
    v_id := (v_item ->> 'id')::uuid;
    IF NOT (v_id = ANY(v_in_place_ids)) THEN
      DELETE FROM cms_private.content_media WHERE id = v_id AND state = 'draft';
    END IF;
  END LOOP;

  RETURN jsonb_build_object('promoted', jsonb_array_length(p_drafts), 'id_map', v_id_map);
END;
$$;
