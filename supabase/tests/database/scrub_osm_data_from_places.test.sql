-- ============================================================
-- pgTAP tests: OSM data copied into `places` (ODbL) is scrubbed
-- Run: npm run db:test  (supabase test db, local stack required)
-- Migration: 20261213151137_scrub_osm_data_from_places.sql
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(7);

INSERT INTO public.places (
  name, category, location, address, street, city, postcode, source, source_id, description,
  phone, website, opening_hours, price_range, rating, reviews_count, images, tags, metadata
) VALUES
  ('Chez Paul', 'resto', 'POINT(1.45 43.58)', '3 rue X, 31000 Toulouse', '3 rue X', 'Toulouse',
   '31000', 'osm', 'tile/test-scrub-1', 'Une brasserie', '+33 5 61 00 00 00',
   'https://chez-paul.example', 'Mo-Sa 12:00-23:00', '€€', 4.2, 12,
   ARRAY['https://example.com/a.jpg'], ARRAY['resto', '€€', 'ouvert'],
   '{"originalPlaceId": "osm-tile/test-scrub-1", "rawCategory": "resto", "rawOpeningHours": ["Mo-Sa 12:00-23:00"], "isOpenNow": true}'::JSONB),
  ('Chez Custom', 'resto', 'POINT(1.46 43.59)', '4 rue Y, 31000 Toulouse', '4 rue Y', 'Toulouse',
   '31000', 'custom', 'test-scrub-custom', 'Saisi par un utilisateur', '+33 5 61 11 11 11',
   'https://custom.example', 'Lu-Ve 9:00-18:00', NULL, NULL, 0, '{}', ARRAY['resto'], '{}'::JSONB);

SELECT public.scrub_osm_places();

SELECT is(
  (SELECT concat_ws('|', address, street, city, postcode, description, phone, website,
                    opening_hours, price_range, rating::TEXT)
   FROM public.places WHERE source_id = 'tile/test-scrub-1'),
  '',
  'scrub_osm_places: address, contact, hours, description, price and rating of an OSM row are emptied'
);

SELECT is(
  (SELECT images FROM public.places WHERE source_id = 'tile/test-scrub-1'),
  '{}'::TEXT[],
  'scrub_osm_places: the images of an OSM row are emptied'
);

SELECT is(
  (SELECT tags FROM public.places WHERE source_id = 'tile/test-scrub-1'),
  ARRAY['resto'],
  'scrub_osm_places: only the category is kept as a tag'
);

SELECT is(
  (SELECT metadata FROM public.places WHERE source_id = 'tile/test-scrub-1'),
  '{"originalPlaceId": "osm-tile/test-scrub-1", "rawCategory": "resto"}'::JSONB,
  'scrub_osm_places: only the original id and category stay in the metadata'
);

SELECT is(
  (SELECT concat_ws('|', name, category::TEXT, source::TEXT, source_id)
   FROM public.places WHERE source_id = 'tile/test-scrub-1'),
  'Chez Paul|resto|osm|tile/test-scrub-1',
  'scrub_osm_places: name, category and OSM id of an OSM row are kept'
);

SELECT is(
  (SELECT concat_ws('|', address, phone, website, opening_hours)
   FROM public.places WHERE source_id = 'test-scrub-custom'),
  '4 rue Y, 31000 Toulouse|+33 5 61 11 11 11|https://custom.example|Lu-Ve 9:00-18:00',
  'scrub_osm_places: a custom place keeps its data'
);

SELECT ok(
  NOT has_function_privilege('authenticated', 'public.scrub_osm_places()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.scrub_osm_places()', 'EXECUTE'),
  'scrub_osm_places: not callable through the API'
);

SELECT * FROM finish();
ROLLBACK;
