-- P3: Extend cms_media list/edit for focal_x/focal_y, responsive metadata readout, and state filter.
-- The migration runner owns the transaction.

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
       OR wanted_format NOT IN ('', 'jpg', 'png', 'webp', 'other')
       OR usage_filter NOT IN ('', 'used', 'unused')
       OR wanted_state NOT IN ('', 'draft', 'published') THEN
      RAISE EXCEPTION 'Invalid media filter' USING ERRCODE = '22023';
    END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC, r.id), '[]'::jsonb)
    INTO result FROM (
      SELECT m.id, m.state, m.revision, m.url, m.alt, m.width, m.height,
        m.focal_x, m.focal_y, m.responsive_url, m.responsive_width,
        m.created_at, f.filename, f.format, s.byte_size,
        coalesce(s.deleting, false) AS deleting,
        EXISTS (SELECT FROM cms_private.content_media_usage u WHERE u.media_id = m.id
          AND (actor <> 'viewer' OR u.state = 'published')) AS used
      FROM cms_private.content_media m
      LEFT JOIN cms_private.content_media_storage s ON s.media_id = m.id
      CROSS JOIN LATERAL (
        SELECT coalesce(s.filename, regexp_replace(split_part(m.url, '?', 1), '^.*/', '')) AS filename,
        coalesce(s.format, nullif(regexp_replace(lower(split_part(m.url, '?', 1)), '^.*\.(jpeg|jpg|png|webp)$', '\1'), lower(split_part(m.url, '?', 1))), 'other') AS format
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
