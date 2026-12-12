-- ============================================================
-- CRAZER SEED: 06_OSM_PLACE_DETAILS.SQL
-- Shared cache of OpenStreetMap tags (ODbL, © OpenStreetMap contributors).
-- Brasserie Vieilledent, Toulouse (node 1856738753): stored 40 days ago, so
-- the app shows it at once and refreshes it from Overpass (stale after 30 days).
-- ============================================================

INSERT INTO public.osm_place_details (osm_type, osm_id, tags, city, fetched_at)
VALUES (
  'node',
  1856738753,
  '{
    "name": "Brasserie Vieilledent",
    "contact:housenumber": "30",
    "contact:street": "Avenue Jules Julien",
    "contact:facebook": "https://www.facebook.com/brasserievieilledent",
    "contact:instagram": "https://www.instagram.com/brasserie_vieilledent/",
    "opening_hours": "Sa 16:00-22:00",
    "product": "beer;sodas",
    "indoor_seating": "yes",
    "outdoor_seating": "yes",
    "microbrewery": "yes",
    "organic": "only"
  }',
  'Toulouse',
  now() - INTERVAL '40 days'
)
ON CONFLICT (osm_type, osm_id) DO NOTHING;
