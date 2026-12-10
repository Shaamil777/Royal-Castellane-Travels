-- P0: Atomic draft-to-published promotion inside cms.publish_snapshot().
-- Ensures selected draft revisions are promoted atomically in the same transaction
-- as snapshot activation, with zero partial promotion on failure.

CREATE FUNCTION cms_private.promote_drafts(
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

  -- Pass 1: Lock and verify every requested draft revision before mutating anything.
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

  -- Pass 2: Promote in dependency order.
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

  -- 2.5 pages
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_drafts) WHERE value ->> 'resource' = 'pages' LOOP
    SELECT * INTO v_p FROM cms_private.content_pages WHERE id = (v_item ->> 'id')::uuid;
    v_media1 := coalesce((v_id_map ->> v_p.hero_media_id::text)::uuid, v_p.hero_media_id);
    v_media2 := coalesce((v_id_map ->> v_p.social_media_id::text)::uuid, v_p.social_media_id);
    INSERT INTO cms_private.content_pages (
      state, position, visible, revision, updated_by, page_key, title,
      hero_media_id, seo_title, seo_description, canonical_url, social_media_id
    ) VALUES (
      'published', v_p.position, v_p.visible, 0, p_actor_id, v_p.page_key, v_p.title,
      v_media1, v_p.seo_title, v_p.seo_description, v_p.canonical_url, v_media2
    )
    ON CONFLICT (state, page_key) DO UPDATE SET
      position = EXCLUDED.position, visible = EXCLUDED.visible,
      revision = cms_private.content_pages.revision + 1, updated_at = now(), updated_by = p_actor_id,
      title = EXCLUDED.title, hero_media_id = EXCLUDED.hero_media_id, seo_title = EXCLUDED.seo_title,
      seo_description = EXCLUDED.seo_description, canonical_url = EXCLUDED.canonical_url,
      social_media_id = EXCLUDED.social_media_id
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

  -- Replace published blocks for any promoted article so block edits/deletions stay exact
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

DROP FUNCTION IF EXISTS cms.publish_snapshot(uuid, text, text, bigint, integer, text, jsonb);

CREATE FUNCTION cms.publish_snapshot(
  p_actor_id            uuid,
  p_snapshot_key        text,
  p_snapshot_hash       text,
  p_snapshot_size_bytes bigint,
  p_schema_version      integer,
  p_change_summary      text,
  p_audit_diff          jsonb,
  p_promoted_drafts     jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, cms
AS $$
DECLARE
  v_actor_role    text;
  v_lock_acquired boolean;
  v_new_id        uuid;
  v_superseded_id uuid;
  v_promote_info  jsonb := '{"promoted":0}'::jsonb;
BEGIN
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: p_actor_id must not be NULL' USING ERRCODE = 'P0005';
  END IF;

  SELECT p.role INTO v_actor_role
    FROM public.admin_profiles AS p
    WHERE p.id = p_actor_id
      AND p.is_active = true
    FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN: actor % is not an active admin', p_actor_id USING ERRCODE = 'P0006';
  END IF;

  IF v_actor_role NOT IN ('super_admin', 'editor') THEN
    RAISE EXCEPTION 'FORBIDDEN: role % is not authorised to publish (required: super_admin or editor)',
      v_actor_role USING ERRCODE = 'P0007';
  END IF;

  SELECT pg_try_advisory_xact_lock(42) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RAISE EXCEPTION 'PUBLISH_CONFLICT: another publish or rollback is already in progress' USING ERRCODE = 'P0001';
  END IF;

  IF p_promoted_drafts IS NOT NULL AND jsonb_typeof(p_promoted_drafts) = 'array' AND jsonb_array_length(p_promoted_drafts) > 0 THEN
    v_promote_info := cms_private.promote_drafts(p_actor_id, p_promoted_drafts);
  END IF;

  UPDATE public.snapshot_versions
    SET status         = 'superseded',
        deactivated_at = now()
    WHERE status = 'active'
    RETURNING id INTO v_superseded_id;

  INSERT INTO public.snapshot_versions (
    snapshot_key, snapshot_hash, schema_version, status,
    published_by, change_summary, published_at, activated_at,
    cache_artifact_written
  ) VALUES (
    p_snapshot_key, p_snapshot_hash, p_schema_version, 'active',
    p_actor_id, coalesce(p_change_summary, ''), now(), now(), false
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.cms_publish_audit (
    actor_id, action, snapshot_id, previous_snapshot_id,
    change_summary, actor_role, audit_diff
  ) VALUES (
    p_actor_id, 'publish', v_new_id, v_superseded_id,
    coalesce(p_change_summary, ''), v_actor_role,
    coalesce(p_audit_diff, '{}'::jsonb) || jsonb_build_object('promotion', v_promote_info)
  );

  RETURN jsonb_build_object(
    'new_snapshot_id', v_new_id,
    'superseded_id',   v_superseded_id,
    'promoted',        coalesce((v_promote_info ->> 'promoted')::integer, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION cms_private.promote_drafts(uuid, jsonb) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION cms.publish_snapshot(uuid, text, text, bigint, integer, text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION cms.publish_snapshot(uuid, text, text, bigint, integer, text, jsonb, jsonb) TO service_role;
