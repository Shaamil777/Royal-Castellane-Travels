-- Content foundation only. The migration runner owns the transaction.
DO $$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Apply CMS content foundation as postgres' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE DOMAIN cms_private.content_slug AS text
  CHECK (length(VALUE) BETWEEN 1 AND 120 AND VALUE ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
CREATE DOMAIN cms_private.content_text AS text
  CHECK (length(VALUE) BETWEEN 1 AND 12000 AND btrim(VALUE) <> '' AND VALUE !~ '<[!?/A-Za-z]');
CREATE DOMAIN cms_private.content_title AS cms_private.content_text CHECK (length(VALUE) <= 180);
CREATE DOMAIN cms_private.content_line AS cms_private.content_text CHECK (length(VALUE) <= 1000);
CREATE DOMAIN cms_private.content_position AS integer CHECK (VALUE BETWEEN 0 AND 1000000);
CREATE DOMAIN cms_private.content_link AS text CHECK (
  length(VALUE) BETWEEN 1 AND 2048 AND VALUE !~ '[[:space:][:cntrl:]<>]'
  AND position(chr(92) IN VALUE) = 0
  AND (VALUE ~ '^(/([^/]|$)|#[a-zA-Z][a-zA-Z0-9_-]*$)'
    OR VALUE ~ '^https://[a-zA-Z0-9.-]+(:[0-9]+)?([/?#]|$)'
    OR VALUE ~ '^tel:\+[1-9][0-9]{6,14}$'
    OR VALUE ~ '^mailto:[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$')
);
CREATE DOMAIN cms_private.content_media_url AS cms_private.content_link CHECK (
  VALUE ~ '^(/assets/[a-zA-Z0-9._/@%+-]+$|https://)'
  AND VALUE !~ '(^|/)\.\.(/|$)'
);

CREATE TABLE cms_private.content_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  asset_key cms_private.content_slug NOT NULL,
  url cms_private.content_media_url NOT NULL,
  alt cms_private.content_line NOT NULL,
  width integer NOT NULL CHECK (width BETWEEN 1 AND 20000),
  height integer NOT NULL CHECK (height BETWEEN 1 AND 20000),
  focal_x integer CHECK (focal_x BETWEEN 0 AND 100),
  focal_y integer CHECK (focal_y BETWEEN 0 AND 100),
  responsive_url cms_private.content_media_url,
  responsive_width integer CHECK (responsive_width > width AND responsive_width <= 20000),
  UNIQUE (state, asset_key),
  CHECK ((focal_x IS NULL) = (focal_y IS NULL)),
  CHECK ((responsive_url IS NULL) = (responsive_width IS NULL))
);

CREATE TABLE cms_private.content_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  singleton boolean NOT NULL CHECK (singleton),
  name cms_private.content_title NOT NULL,
  short_name cms_private.content_title,
  tagline cms_private.content_line,
  location cms_private.content_title,
  category cms_private.content_title,
  address cms_private.content_line,
  email cms_private.content_line CHECK (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  whatsapp_number cms_private.content_title CHECK (whatsapp_number ~ '^[1-9][0-9]{6,14}$'),
  whatsapp_greeting cms_private.content_line,
  google_rating numeric(4,2) CHECK (google_rating BETWEEN 0 AND 5),
  google_review_count integer CHECK (google_review_count >= 0),
  google_reviews_url cms_private.content_link,
  seo_title cms_private.content_title,
  seo_description cms_private.content_line,
  canonical_url cms_private.content_link CHECK (canonical_url ~ '^(/|https://)'),
  social_media_id uuid REFERENCES cms_private.content_media(id),
  UNIQUE (state, singleton)
);

CREATE TABLE cms_private.content_phones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  phone_key cms_private.content_slug NOT NULL,
  label cms_private.content_title,
  number cms_private.content_title NOT NULL CHECK (number ~ '^\+[1-9][0-9]{6,14}$'),
  display cms_private.content_title NOT NULL,
  is_primary boolean NOT NULL,
  UNIQUE (state, phone_key)
);

CREATE TABLE cms_private.content_navigation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  placement text NOT NULL CHECK (placement IN ('main', 'footer', 'header-cta', 'social')),
  item_key cms_private.content_slug NOT NULL,
  label cms_private.content_title NOT NULL,
  href cms_private.content_link NOT NULL,
  footer_label cms_private.content_title,
  UNIQUE (state, placement, item_key)
);

CREATE TABLE cms_private.content_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  page_key text NOT NULL CHECK (page_key IN ('home', 'about', 'contact', 'blog', 'footer', 'drawer')),
  title cms_private.content_title NOT NULL,
  hero_media_id uuid REFERENCES cms_private.content_media(id),
  seo_title cms_private.content_title,
  seo_description cms_private.content_line,
  canonical_url cms_private.content_link CHECK (canonical_url ~ '^(/|https://)'),
  social_media_id uuid REFERENCES cms_private.content_media(id),
  UNIQUE (state, page_key),
  UNIQUE (id, state)
);

CREATE TABLE cms_private.content_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  page_id uuid NOT NULL,
  section_key cms_private.content_slug NOT NULL,
  eyebrow cms_private.content_title,
  heading cms_private.content_title,
  subheading cms_private.content_title,
  body cms_private.content_text,
  cta_label cms_private.content_title,
  cta_href cms_private.content_link,
  secondary_label cms_private.content_title,
  secondary_href cms_private.content_link,
  UNIQUE (page_id, section_key),
  UNIQUE (id, state),
  FOREIGN KEY (page_id, state) REFERENCES cms_private.content_pages(id, state),
  CHECK ((cta_label IS NULL) = (cta_href IS NULL)),
  CHECK (secondary_href IS NULL OR secondary_label IS NOT NULL)
);

CREATE TABLE cms_private.content_section_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  section_id uuid NOT NULL,
  item_key cms_private.content_slug NOT NULL,
  label cms_private.content_title,
  body cms_private.content_text,
  href cms_private.content_link,
  media_id uuid REFERENCES cms_private.content_media(id),
  UNIQUE (section_id, item_key),
  FOREIGN KEY (section_id, state) REFERENCES cms_private.content_sections(id, state),
  CHECK (num_nonnulls(label, body, href, media_id) > 0)
);

CREATE TABLE cms_private.content_destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  slug cms_private.content_slug NOT NULL,
  name cms_private.content_title NOT NULL,
  description cms_private.content_line,
  media_id uuid REFERENCES cms_private.content_media(id),
  href cms_private.content_link NOT NULL,
  seo_title cms_private.content_title,
  seo_description cms_private.content_line,
  canonical_url cms_private.content_link CHECK (canonical_url ~ '^(/|https://)'),
  social_media_id uuid REFERENCES cms_private.content_media(id),
  UNIQUE (state, slug)
);

CREATE TABLE cms_private.content_leaders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  slug cms_private.content_slug NOT NULL,
  name cms_private.content_title NOT NULL,
  designation cms_private.content_title NOT NULL,
  image_id uuid REFERENCES cms_private.content_media(id),
  short_description cms_private.content_line,
  biography cms_private.content_text,
  UNIQUE (state, slug)
);

CREATE TABLE cms_private.content_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  slug cms_private.content_slug NOT NULL,
  label cms_private.content_title NOT NULL,
  UNIQUE (state, slug)
);

CREATE TABLE cms_private.content_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  slug cms_private.content_slug NOT NULL,
  title cms_private.content_title NOT NULL,
  excerpt cms_private.content_line NOT NULL,
  category_id uuid NOT NULL REFERENCES cms_private.content_categories(id),
  featured_media_id uuid REFERENCES cms_private.content_media(id),
  author_name cms_private.content_title,
  author_role cms_private.content_title,
  reading_time integer CHECK (reading_time BETWEEN 1 AND 600),
  featured boolean NOT NULL,
  published_on date CHECK (published_on BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
  updated_on date CHECK (updated_on BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
  seo_title cms_private.content_title,
  seo_description cms_private.content_line,
  canonical_url cms_private.content_link CHECK (canonical_url ~ '^(/|https://)'),
  social_media_id uuid REFERENCES cms_private.content_media(id),
  UNIQUE (state, slug),
  UNIQUE (id, state),
  CHECK (state <> 'published' OR published_on IS NOT NULL),
  CHECK (updated_on IS NULL OR published_on IS NULL OR updated_on >= published_on),
  CHECK (author_role IS NULL OR author_name IS NOT NULL)
);

CREATE TABLE cms_private.content_article_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  position cms_private.content_position NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  article_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('paragraph', 'heading', 'image', 'list')),
  heading_level integer CHECK (heading_level BETWEEN 2 AND 4),
  body cms_private.content_text,
  media_id uuid REFERENCES cms_private.content_media(id),
  caption cms_private.content_line,
  list_style text CHECK (list_style IN ('bullet', 'numbered')),
  items cms_private.content_line[] CHECK (cardinality(items) BETWEEN 1 AND 50 AND array_ndims(items) = 1 AND array_position(items, NULL) IS NULL),
  FOREIGN KEY (article_id, state) REFERENCES cms_private.content_articles(id, state),
  CHECK (CASE kind
    WHEN 'paragraph' THEN body IS NOT NULL AND num_nonnulls(heading_level, media_id, caption, list_style, items) = 0
    WHEN 'heading' THEN body IS NOT NULL AND heading_level IS NOT NULL AND num_nonnulls(media_id, caption, list_style, items) = 0
    WHEN 'image' THEN media_id IS NOT NULL AND num_nonnulls(body, heading_level, list_style, items) = 0
    WHEN 'list' THEN list_style IS NOT NULL AND items IS NOT NULL AND num_nonnulls(body, heading_level, media_id, caption) = 0
  END)
);

CREATE UNIQUE INDEX content_phones_one_primary_per_state ON cms_private.content_phones(state) WHERE is_primary;
CREATE UNIQUE INDEX content_navigation_one_cta_per_state ON cms_private.content_navigation(state) WHERE placement = 'header-cta';
CREATE INDEX content_articles_category ON cms_private.content_articles(category_id);
CREATE INDEX content_article_blocks_order ON cms_private.content_article_blocks(article_id, position, id);
CREATE INDEX content_section_items_order ON cms_private.content_section_items(section_id, position, id);

ALTER TABLE cms_private.content_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_phones ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_navigation ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_section_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_leaders ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_private.content_article_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE
  cms_private.content_media,
  cms_private.content_settings,
  cms_private.content_phones,
  cms_private.content_navigation,
  cms_private.content_pages,
  cms_private.content_sections,
  cms_private.content_section_items,
  cms_private.content_destinations,
  cms_private.content_leaders,
  cms_private.content_categories,
  cms_private.content_articles,
  cms_private.content_article_blocks
FROM PUBLIC, anon, authenticated, service_role;

-- The table allowlist and editable column list are owned by the migration, never the caller.
CREATE FUNCTION cms_private.content_resource(p_resource text)
RETURNS TABLE (relation regclass, fields text[])
LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp
AS $$
  SELECT config.relation::regclass, config.fields
  FROM (VALUES
    ('media', 'cms_private.content_media', ARRAY['asset_key', 'url', 'alt', 'width', 'height', 'focal_x', 'focal_y', 'responsive_url', 'responsive_width']),
    ('settings', 'cms_private.content_settings', ARRAY['singleton', 'name', 'short_name', 'tagline', 'location', 'category', 'address', 'email', 'whatsapp_number', 'whatsapp_greeting', 'google_rating', 'google_review_count', 'google_reviews_url', 'seo_title', 'seo_description', 'canonical_url', 'social_media_id']),
    ('phones', 'cms_private.content_phones', ARRAY['phone_key', 'label', 'number', 'display', 'is_primary']),
    ('navigation', 'cms_private.content_navigation', ARRAY['placement', 'item_key', 'label', 'href', 'footer_label']),
    ('pages', 'cms_private.content_pages', ARRAY['page_key', 'title', 'hero_media_id', 'seo_title', 'seo_description', 'canonical_url', 'social_media_id']),
    ('sections', 'cms_private.content_sections', ARRAY['page_id', 'section_key', 'eyebrow', 'heading', 'subheading', 'body', 'cta_label', 'cta_href', 'secondary_label', 'secondary_href']),
    ('section_items', 'cms_private.content_section_items', ARRAY['section_id', 'item_key', 'label', 'body', 'href', 'media_id']),
    ('destinations', 'cms_private.content_destinations', ARRAY['slug', 'name', 'description', 'media_id', 'href', 'seo_title', 'seo_description', 'canonical_url', 'social_media_id']),
    ('leaders', 'cms_private.content_leaders', ARRAY['slug', 'name', 'designation', 'image_id', 'short_description', 'biography']),
    ('categories', 'cms_private.content_categories', ARRAY['slug', 'label']),
    ('articles', 'cms_private.content_articles', ARRAY['slug', 'title', 'excerpt', 'category_id', 'featured_media_id', 'author_name', 'author_role', 'reading_time', 'featured', 'published_on', 'updated_on', 'seo_title', 'seo_description', 'canonical_url', 'social_media_id']),
    ('article_blocks', 'cms_private.content_article_blocks', ARRAY['article_id', 'kind', 'heading_level', 'body', 'media_id', 'caption', 'list_style', 'items'])
  ) AS config(resource, relation, fields)
  WHERE config.resource = p_resource;
$$;

CREATE FUNCTION cms_private.content_actor(p_operation text)
RETURNS text
LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_id uuid := auth.uid();
  actor_role text;
BEGIN
  IF actor_id IS NULL OR (auth.jwt() ->> 'role') IS DISTINCT FROM 'authenticated'
     OR NOT coalesce(auth.jwt() -> 'amr' @> '[{"method":"password"}]'::jsonb, false) THEN
    RAISE EXCEPTION 'Content access forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_operation = 'read' THEN
    SELECT role INTO actor_role FROM public.admin_profiles WHERE id = actor_id AND is_active;
  ELSE
    -- Coordinate with profile deactivation and demotion for the duration of the write.
    SELECT role INTO actor_role FROM public.admin_profiles WHERE id = actor_id AND is_active FOR SHARE;
  END IF;
  IF actor_role IS NULL OR (p_operation = 'write' AND actor_role NOT IN ('editor', 'super_admin'))
     OR (p_operation = 'delete' AND actor_role <> 'super_admin') THEN
    RAISE EXCEPTION 'Content access forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN actor_role;
END;
$$;

CREATE FUNCTION cms_rpc_private.cms_content_list(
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
     FROM (SELECT * FROM %s WHERE state = $1 AND ($2 IS NULL OR id = $2)
           ORDER BY position, id LIMIT $3 OFFSET $4) AS r',
    config.relation
  ) INTO result USING p_state, p_id, p_limit, p_offset;
  RETURN result;
END;
$$;

CREATE FUNCTION cms_rpc_private.cms_content_save(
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

CREATE FUNCTION cms_rpc_private.cms_content_delete(p_resource text, p_id uuid, p_expected_revision integer)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  config record;
  deleted_id uuid;
BEGIN
  PERFORM cms_private.content_actor('delete');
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

CREATE FUNCTION public.cms_content_list(
  p_resource text, p_state text, p_id uuid, p_limit integer, p_offset integer
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_content_list(p_resource, p_state, p_id, p_limit, p_offset); $$;

CREATE FUNCTION public.cms_content_save(
  p_resource text, p_id uuid, p_expected_revision integer, p_values jsonb
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_content_save(p_resource, p_id, p_expected_revision, p_values); $$;

CREATE FUNCTION public.cms_content_delete(p_resource text, p_id uuid, p_expected_revision integer)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_content_delete(p_resource, p_id, p_expected_revision); $$;

REVOKE ALL ON FUNCTION cms_private.content_resource(text), cms_private.content_actor(text)
FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION
  public.cms_content_list(text, text, uuid, integer, integer),
  public.cms_content_save(text, uuid, integer, jsonb),
  public.cms_content_delete(text, uuid, integer),
  cms_rpc_private.cms_content_list(text, text, uuid, integer, integer),
  cms_rpc_private.cms_content_save(text, uuid, integer, jsonb),
  cms_rpc_private.cms_content_delete(text, uuid, integer)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  public.cms_content_list(text, text, uuid, integer, integer),
  public.cms_content_save(text, uuid, integer, jsonb),
  public.cms_content_delete(text, uuid, integer),
  cms_rpc_private.cms_content_list(text, text, uuid, integer, integer),
  cms_rpc_private.cms_content_save(text, uuid, integer, jsonb),
  cms_rpc_private.cms_content_delete(text, uuid, integer)
TO authenticated;
