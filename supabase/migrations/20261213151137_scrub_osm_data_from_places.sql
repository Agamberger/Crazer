-- ============================================================
-- Migration: scrub_osm_data_from_places
-- Description: OpenStreetMap data is ODbL: its address, phone, website, opening hours
--   and other tags live only in `osm_place_details`, never in Crazer's own tables.
--   Before this migration the app copied them into `places` when an OSM place was saved.
--   `scrub_osm_places()` empties these copies on every `source = 'osm'` row. Kept: id,
--   name, category, location, source, source_id, country_code, created_by, is_public,
--   timestamps, the category as the only tag, and `originalPlaceId` / `rawCategory` in
--   the metadata. Links from outings and activities (place_id) are unchanged.
-- Tests: supabase/tests/database/scrub_osm_data_from_places.test.sql
-- ============================================================

CREATE OR REPLACE FUNCTION public.scrub_osm_places()
RETURNS VOID
LANGUAGE sql
SET search_path = ''
AS $$
  UPDATE public.places
  SET address = NULL,
      street = NULL,
      city = NULL,
      postcode = NULL,
      source_url = NULL,
      description = NULL,
      phone = NULL,
      website = NULL,
      opening_hours = NULL,
      price_range = NULL,
      rating = NULL,
      reviews_count = 0,
      images = '{}',
      tags = CASE WHEN category IS NULL OR category::TEXT = 'autre' THEN '{}' ELSE ARRAY[category::TEXT] END,
      metadata = jsonb_strip_nulls(jsonb_build_object(
        'originalPlaceId', metadata -> 'originalPlaceId',
        'rawCategory', metadata -> 'rawCategory'
      ))
  WHERE source = 'osm';
$$;

-- Internal function: not exposed through the API
REVOKE EXECUTE ON FUNCTION public.scrub_osm_places() FROM PUBLIC, anon, authenticated;

SELECT public.scrub_osm_places();
