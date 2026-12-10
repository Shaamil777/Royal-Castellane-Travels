-- Extend draft fields on the existing private collections. The migration runner owns the transaction.
ALTER TABLE cms_private.content_destinations
  ADD COLUMN region cms_private.content_title,
  ADD COLUMN featured boolean DEFAULT false,
  ADD COLUMN image_alt cms_private.content_line,
  ADD CONSTRAINT content_destinations_alt_needs_media CHECK (image_alt IS NULL OR media_id IS NOT NULL);

ALTER TABLE cms_private.content_leaders
  ADD COLUMN image_alt cms_private.content_line,
  ADD CONSTRAINT content_leaders_alt_needs_media CHECK (image_alt IS NULL OR image_id IS NOT NULL),
  ADD CONSTRAINT content_leaders_approved_director_names CHECK (
    (slug <> 'sudheesh-kumar-valappil' OR name = 'SUDHEESH KUMAR V') AND
    (slug <> 'abdul-samad-muthassikavu' OR name = 'ABDUL SAMAD MK')
  );

CREATE FUNCTION cms_private.keep_approved_director_identity()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF OLD.slug IN ('sudheesh-kumar-valappil', 'abdul-samad-muthassikavu') AND
     (NEW.slug IS DISTINCT FROM OLD.slug OR NEW.name IS DISTINCT FROM OLD.name) THEN
    RAISE EXCEPTION 'The approved director identity cannot change' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION cms_private.keep_approved_director_identity() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER content_leaders_keep_approved_director_identity
BEFORE UPDATE OF slug, name ON cms_private.content_leaders
FOR EACH ROW EXECUTE FUNCTION cms_private.keep_approved_director_identity();

-- Retain the existing RPC boundaries and ACLs. Extend only the column allowlist.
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
    ('article_blocks', 'cms_private.content_article_blocks', ARRAY['article_id', 'kind', 'heading_level', 'body', 'media_id', 'caption', 'list_style', 'items'])
  ) AS config(resource, relation, fields)
  WHERE config.resource = p_resource;
$$;
