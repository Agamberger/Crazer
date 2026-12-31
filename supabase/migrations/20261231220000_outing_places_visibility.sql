-- ============================================================
-- outing_map_places also tells whether a place is public: the app shows the details of a venue
-- (and looks them up outside Crazer), never those of a private address (« Chez Tom »).
--
-- The returned columns change, which CREATE OR REPLACE refuses. SECURITY INVOKER as before: the
-- caller only gets what the policies let them read.
-- ============================================================
DROP FUNCTION public.outing_map_places(UUID);

CREATE FUNCTION public.outing_map_places(p_outing_id UUID)
RETURNS TABLE (
  id UUID,
  name TEXT,
  address TEXT,
  category public.place_category,
  google_place_id TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  is_public BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT p.id, p.name, p.address, p.category,
    CASE WHEN p.source = 'google' THEN p.source_id END,
    ST_Y(p.location::geometry), ST_X(p.location::geometry), p.is_public
  FROM public.places p
  WHERE p.id IN (
    SELECT place_id FROM public.planned_outings
      WHERE outing_id = p_outing_id AND status <> 'cancelled'
        AND (status <> 'skipped' OR started_at IS NOT NULL)
    UNION SELECT o.place_id FROM public.outing_step_options o
      JOIN public.planned_outings s ON s.id = o.step_id
      WHERE o.outing_id = p_outing_id AND s.status <> 'cancelled'
        AND (s.status <> 'skipped' OR s.started_at IS NOT NULL)
    UNION SELECT place_id FROM public.outing_activities WHERE outing_id = p_outing_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.outing_map_places(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.outing_map_places(UUID) TO authenticated;
