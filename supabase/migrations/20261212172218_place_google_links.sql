-- ============================================================
-- Migration: place_google_links
-- Description: link of an OpenStreetMap or Crazer place to its Google place ID.
--
--   The unified place sheet completes a place with live Google data. The first
--   time it is opened, the app looks the place up on Google; when Google knows
--   it (same name, within 100 m), the link is stored here for everyone, so the
--   lookup is not repeated.
--
--   Google rule (Maps Platform terms): the place ID is the only Google value
--   that may be stored. No name, address, position or any other Google content
--   is kept here. A place Google does not know is remembered as `no_match`
--   and looked up again after 30 days.
--
--   - Read: any signed-in user.
--   - Write: only through link_google_place (SECURITY DEFINER).
-- Tests: supabase/tests/database/place_google_links.test.sql
-- ============================================================

CREATE TABLE public.place_google_links (
  source          TEXT NOT NULL CHECK (source IN ('osm', 'crazer')),
  -- OSM element (« node/1856738753 ») or Crazer place id (UUID).
  source_ref      TEXT NOT NULL CHECK (
    (source = 'osm' AND source_ref ~ '^(node|way|relation)/[1-9][0-9]{0,17}$')
    OR (source = 'crazer' AND source_ref ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
  ),
  google_place_id TEXT CHECK (google_place_id ~ '^[A-Za-z0-9_-]{10,255}$'),
  status          TEXT NOT NULL CHECK (status IN ('matched', 'no_match')),
  checked_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (source, source_ref),
  CONSTRAINT place_google_links_status_matches_id CHECK (
    (status = 'matched' AND google_place_id IS NOT NULL)
    OR (status = 'no_match' AND google_place_id IS NULL)
  )
);

COMMENT ON TABLE public.place_google_links IS
  'Link of an OSM / Crazer place to its Google place ID. Place ID only: no other Google content is stored.';

ALTER TABLE public.place_google_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.place_google_links FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.place_google_links TO authenticated;

CREATE POLICY "place_google_links_read_signed_in"
  ON public.place_google_links
  FOR SELECT
  TO authenticated
  USING (true);

/**
 * Stores the Google place ID of an OSM / Crazer place, or `no_match` when the ID is NULL.
 * Errors: 42501 not signed in · 22023 invalid source, reference or Google place ID.
 * A link checked less than an hour ago is kept.
 */
CREATE FUNCTION public.link_google_place(
  p_source          TEXT,
  p_source_ref      TEXT,
  p_google_place_id TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = '42501';
  END IF;
  IF p_source IS NULL OR p_source NOT IN ('osm', 'crazer') OR p_source_ref IS NULL THEN
    RAISE EXCEPTION 'invalid place reference' USING ERRCODE = '22023';
  END IF;
  IF p_google_place_id IS NOT NULL AND p_google_place_id !~ '^[A-Za-z0-9_-]{10,255}$' THEN
    RAISE EXCEPTION 'invalid Google place id' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.place_google_links AS l (source, source_ref, google_place_id, status, checked_at)
  VALUES (
    p_source, p_source_ref, p_google_place_id,
    CASE WHEN p_google_place_id IS NULL THEN 'no_match' ELSE 'matched' END,
    now()
  )
  ON CONFLICT (source, source_ref) DO UPDATE
    SET google_place_id = EXCLUDED.google_place_id,
        status = EXCLUDED.status,
        checked_at = EXCLUDED.checked_at
    WHERE l.checked_at < now() - INTERVAL '1 hour';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.link_google_place(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_google_place(TEXT, TEXT, TEXT) TO authenticated;
