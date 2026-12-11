-- Extend the existing article block table. The migration runner owns the transaction.
ALTER TABLE cms_private.content_article_blocks
  ADD COLUMN image_alt cms_private.content_line,
  ADD COLUMN image_width integer CHECK (image_width BETWEEN 1 AND 20000),
  ADD COLUMN image_height integer CHECK (image_height BETWEEN 1 AND 20000),
  ADD CONSTRAINT content_article_block_image_metadata CHECK (
    (kind = 'image' OR num_nonnulls(image_alt, image_width, image_height) = 0)
    AND (image_width IS NULL) = (image_height IS NULL)
  );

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
    ('pages', 'cms_private.content_pages', ARRAY['page_key', 'title', 'hero_media_id', 'seo_title', 'seo_description', 'canonical_url', 'social_media_id']),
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

CREATE FUNCTION cms_rpc_private.cms_blog_draft_action(
  p_kind text, p_id uuid, p_revision integer, p_blocks jsonb
) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_source cms_private.content_articles%ROWTYPE;
  v_new_id uuid;
  v_actual jsonb;
BEGIN
  IF p_kind IS DISTINCT FROM 'clone' AND p_kind IS DISTINCT FROM 'delete' THEN
    RAISE EXCEPTION 'Invalid journal operation' USING ERRCODE = '22023';
  END IF;
  PERFORM cms_private.content_actor(CASE WHEN p_kind = 'clone' THEN 'write' ELSE 'delete' END);
  IF p_id IS NULL OR p_revision IS NULL OR p_revision < 0 OR
     (p_kind = 'clone' AND p_blocks IS NOT NULL) OR
     (p_kind = 'delete' AND jsonb_typeof(p_blocks) IS DISTINCT FROM 'object') THEN
    RAISE EXCEPTION 'Invalid journal draft data' USING ERRCODE = '22023';
  END IF;

  IF p_kind = 'clone' THEN
    SELECT * INTO v_source FROM cms_private.content_articles
      WHERE id = p_id AND state = 'published' FOR SHARE;
    IF NOT FOUND OR v_source.revision IS DISTINCT FROM p_revision THEN
      RAISE EXCEPTION 'Published article missing or changed' USING ERRCODE = '40001';
    END IF;
    INSERT INTO cms_private.content_articles (updated_by, slug, title, excerpt, category_id, featured_media_id,
      author_name, author_role, reading_time, featured, published_on, updated_on, seo_title, seo_description,
      canonical_url, social_media_id, position, visible)
      VALUES (auth.uid(), v_source.slug, v_source.title, v_source.excerpt, v_source.category_id, v_source.featured_media_id,
        v_source.author_name, v_source.author_role, v_source.reading_time, v_source.featured, v_source.published_on,
        v_source.updated_on, v_source.seo_title, v_source.seo_description, v_source.canonical_url,
        v_source.social_media_id, v_source.position, v_source.visible) RETURNING id INTO v_new_id;
    INSERT INTO cms_private.content_article_blocks (updated_by, article_id, kind, heading_level, body,
      media_id, caption, image_alt, image_width, image_height, list_style, items, position, visible)
      SELECT auth.uid(), v_new_id, kind, heading_level, body, media_id, caption, image_alt, image_width,
        image_height, list_style, items, position, visible
      FROM cms_private.content_article_blocks WHERE article_id = p_id AND state = 'published';
    RETURN jsonb_build_object('id', v_new_id, 'revision', 0);
  END IF;

  -- Lock the article against new child references, then verify the body shown at confirmation.
  SELECT * INTO v_source FROM cms_private.content_articles WHERE id = p_id AND state = 'draft' FOR UPDATE;
  IF NOT FOUND OR v_source.revision IS DISTINCT FROM p_revision THEN
    RAISE EXCEPTION 'Draft article missing or changed' USING ERRCODE = '40001';
  END IF;
  SELECT COALESCE(jsonb_object_agg(locked.id::text, locked.revision), '{}'::jsonb) INTO v_actual
    FROM (SELECT id, revision FROM cms_private.content_article_blocks
      WHERE article_id = p_id AND state = 'draft' ORDER BY id FOR UPDATE) AS locked;
  IF v_actual IS DISTINCT FROM p_blocks THEN
    RAISE EXCEPTION 'Draft article blocks changed' USING ERRCODE = '40001';
  END IF;
  DELETE FROM cms_private.content_article_blocks WHERE article_id = p_id AND state = 'draft';
  DELETE FROM cms_private.content_articles WHERE id = p_id AND state = 'draft';
  RETURN jsonb_build_object('revision', p_revision, 'deleted', true);
END;
$$;

CREATE FUNCTION public.cms_blog_draft_action(p_kind text, p_id uuid, p_revision integer, p_blocks jsonb)
RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$ SELECT cms_rpc_private.cms_blog_draft_action(p_kind, p_id, p_revision, p_blocks); $$;

REVOKE ALL ON FUNCTION cms_rpc_private.cms_blog_draft_action(text, uuid, integer, jsonb),
  public.cms_blog_draft_action(text, uuid, integer, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION cms_rpc_private.cms_blog_draft_action(text, uuid, integer, jsonb),
  public.cms_blog_draft_action(text, uuid, integer, jsonb) TO authenticated;
