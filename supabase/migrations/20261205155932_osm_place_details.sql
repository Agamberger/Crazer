-- ============================================================
-- Migration: osm_place_details
-- Description: shared cache of the OpenStreetMap details of map places.
--
--   The place sheet of an OSM place (read from the map tiles) shows the useful
--   tags of its OSM element (address, hours, contact, social links, seating,
--   diet, accessibility…), fetched from a public Overpass instance. The first
--   user who opens the sheet stores them here; everyone then reads them from
--   Crazer for 30 days (freshness decided by the app), which spares the public
--   Overpass instances.
--
--   Licence: OSM data is under ODbL. It is kept in this table only, apart from
--   the Crazer contributions (place_photos, place_hours_proposals,
--   place_reviews, places), so it stays a separate database that can be shared
--   alike without touching Crazer's own data. The app credits
--   « © OpenStreetMap contributors » wherever it is shown.
--
--   - Read: any signed-in user.
--   - Write: only through upsert_osm_place_details (SECURITY DEFINER), which
--     keeps only the allowed tag keys, bounds the values and refuses to rewrite
--     a row stored less than an hour ago.
-- Tests: supabase/tests/database/osm_place_details.test.sql
-- ============================================================

CREATE TABLE public.osm_place_details (
  osm_type   TEXT NOT NULL CHECK (osm_type IN ('node', 'way', 'relation')),
  osm_id     BIGINT NOT NULL CHECK (osm_id > 0),
  tags       JSONB NOT NULL DEFAULT '{}'::JSONB CHECK (jsonb_typeof(tags) = 'object'),
  -- Municipality of the element (Overpass is_in), when its tags give no city.
  city       TEXT CHECK (city IS NULL OR char_length(city) BETWEEN 1 AND 120),
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (osm_type, osm_id)
);

COMMENT ON TABLE public.osm_place_details IS
  'OpenStreetMap tags of map places (ODbL, © OpenStreetMap contributors), cached from Overpass. Kept apart from Crazer contributions.';

ALTER TABLE public.osm_place_details ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.osm_place_details FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.osm_place_details TO authenticated;

CREATE POLICY "osm_place_details_read_signed_in"
  ON public.osm_place_details
  FOR SELECT
  TO authenticated
  USING (true);

-- ------------------------------------------------------------
-- Tag keys the app shows (same list as USEFUL_OSM_TAG_KEYS in
-- src/features/carte/utils/osmTags.ts).
-- ------------------------------------------------------------
CREATE FUNCTION public.osm_place_detail_tag_keys()
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT ARRAY[
    'name', 'name:fr',
    'addr:housenumber', 'addr:street', 'addr:postcode', 'addr:city',
    'contact:housenumber', 'contact:street', 'contact:postcode', 'contact:city',
    'opening_hours',
    'phone', 'contact:phone', 'contact:mobile',
    'website', 'contact:website',
    'contact:facebook', 'facebook', 'contact:instagram', 'instagram',
    'cuisine', 'product',
    'outdoor_seating', 'indoor_seating', 'microbrewery', 'organic', 'wheelchair',
    'diet:vegetarian', 'diet:vegan', 'internet_access', 'internet_access:fee'
  ]::TEXT[];
$$;

/**
 * Stores (or refreshes) the useful OSM tags of one element.
 * Errors: 42501 not signed in · 22023 invalid element, tags or city.
 * A row stored less than an hour ago is left as it is.
 */
CREATE FUNCTION public.upsert_osm_place_details(
  p_osm_type TEXT,
  p_osm_id   BIGINT,
  p_tags     JSONB,
  p_city     TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entry RECORD;
  v_city  TEXT := NULLIF(btrim(p_city), '');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = '42501';
  END IF;
  IF p_osm_type IS NULL OR p_osm_type NOT IN ('node', 'way', 'relation')
     OR p_osm_id IS NULL OR p_osm_id <= 0 THEN
    RAISE EXCEPTION 'invalid OSM element' USING ERRCODE = '22023';
  END IF;
  IF p_tags IS NULL OR jsonb_typeof(p_tags) <> 'object' THEN
    RAISE EXCEPTION 'tags must be an object' USING ERRCODE = '22023';
  END IF;
  FOR v_entry IN SELECT key, value FROM jsonb_each(p_tags) LOOP
    IF NOT v_entry.key = ANY (public.osm_place_detail_tag_keys()) THEN
      RAISE EXCEPTION 'tag % is not stored', v_entry.key USING ERRCODE = '22023';
    END IF;
    IF jsonb_typeof(v_entry.value) <> 'string'
       OR char_length(v_entry.value #>> '{}') NOT BETWEEN 1 AND 255 THEN
      RAISE EXCEPTION 'tag % must be a text of 1 to 255 characters', v_entry.key
        USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF v_city IS NOT NULL AND char_length(v_city) > 120 THEN
    RAISE EXCEPTION 'city is too long' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.osm_place_details AS d (osm_type, osm_id, tags, city, fetched_at)
  VALUES (p_osm_type, p_osm_id, p_tags, v_city, now())
  ON CONFLICT (osm_type, osm_id) DO UPDATE
    SET tags = EXCLUDED.tags, city = EXCLUDED.city, fetched_at = EXCLUDED.fetched_at
    WHERE d.fetched_at < now() - INTERVAL '1 hour';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.upsert_osm_place_details(TEXT, BIGINT, JSONB, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_osm_place_details(TEXT, BIGINT, JSONB, TEXT)
  TO authenticated;
