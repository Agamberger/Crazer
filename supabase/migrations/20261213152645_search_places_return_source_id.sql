-- ============================================================
-- Migration: search_places_return_source_id
-- Description: `search_places` now also returns `source_id` (external id of the place:
--   OSM element of a saved OSM place). The app uses it to look a saved OSM place up by
--   its element in `osm_place_details` instead of by its name.
--   The return type changes, so the function is dropped and created again (same
--   arguments, same body, same grants).
-- Tests: supabase/tests/database/search_places.test.sql
-- ============================================================

DROP FUNCTION public.search_places(TEXT, FLOAT8, FLOAT8, INTEGER, public.place_category, INTEGER);

CREATE FUNCTION public.search_places(
  query         TEXT DEFAULT NULL,
  lat           FLOAT8 DEFAULT NULL,
  lng           FLOAT8 DEFAULT NULL,
  radius_m      INTEGER DEFAULT 2000,
  filter_cat    public.place_category DEFAULT NULL,
  max_results   INTEGER DEFAULT 30
)
RETURNS TABLE (
  id            UUID,
  name          TEXT,
  category      public.place_category,
  latitude      FLOAT8,
  longitude     FLOAT8,
  address       TEXT,
  city          TEXT,
  rating        DECIMAL(3,2),
  reviews_count INTEGER,
  price_range   TEXT,
  images        TEXT[],
  tags          TEXT[],
  source        public.place_source,
  source_id     TEXT,
  distance_m    FLOAT8
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH params AS (
    SELECT
      (
        SELECT CASE WHEN numnode(q) > 0 THEN q END
        FROM (
          SELECT to_tsquery('french', string_agg(quote_literal(tok) || ':*', ' & ')) AS q
          FROM regexp_split_to_table(lower(unaccent(coalesce(query, ''))), '[^[:alnum:]]+') AS tok
          WHERE tok <> ''
        ) AS built
      ) AS tsq,
      CASE WHEN lat IS NOT NULL AND lng IS NOT NULL
        THEN ST_MakePoint(lng, lat)::geography
      END AS origin,
      LEAST(GREATEST(coalesce(radius_m, 2000), 1), 1000000) AS radius,
      LEAST(GREATEST(coalesce(max_results, 30), 1), 100) AS lim
  )
  SELECT
    p.id,
    p.name,
    p.category,
    ST_Y(p.location::geometry) AS latitude,
    ST_X(p.location::geometry) AS longitude,
    p.address,
    p.city,
    p.rating,
    p.reviews_count,
    p.price_range,
    p.images,
    p.tags,
    p.source,
    p.source_id,
    CASE WHEN params.origin IS NOT NULL
      THEN ST_Distance(p.location, params.origin)
    END AS distance_m
  FROM public.places p, params
  WHERE
    p.is_public = true
    AND p.source <> 'google'
    AND p.location IS NOT NULL
    AND (params.origin IS NULL OR ST_DWithin(p.location, params.origin, params.radius))
    AND (filter_cat IS NULL OR p.category = filter_cat)
    AND (params.tsq IS NULL OR p.search_vector @@ params.tsq)
  ORDER BY
    CASE WHEN params.tsq IS NOT NULL THEN ts_rank(p.search_vector, params.tsq) ELSE 1 END DESC,
    CASE WHEN params.origin IS NOT NULL THEN ST_Distance(p.location, params.origin) ELSE 0 END ASC,
    p.id
  LIMIT (SELECT lim FROM params);
$$;

GRANT EXECUTE ON FUNCTION
  public.search_places(TEXT, FLOAT8, FLOAT8, INTEGER, public.place_category, INTEGER)
  TO anon, authenticated;
