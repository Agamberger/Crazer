-- ============================================================
-- Votes of the group on the moments of the calendar: any attendee can propose a day to come,
-- not only the organizer, until the date is chosen.
-- Tests : supabase/tests/database/outing_votes.test.sql
-- ============================================================
CREATE FUNCTION public.vote_outing_slots(p_outing_id UUID, p_slots JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_start_date TIMESTAMPTZ;
  v_days DATE[];
  v_left_days DATE[];
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.is_outing_attendee(p_outing_id) THEN
    RAISE EXCEPTION 'only an attendee can vote' USING ERRCODE = '42501';
  END IF;
  IF p_slots IS NULL OR jsonb_typeof(p_slots) <> 'array' THEN
    RAISE EXCEPTION 'slots must be a JSON array' USING ERRCODE = '22023';
  END IF;

  -- One vote at a time, never while the date is being chosen: a day somebody else is voting for
  -- is not removed.
  SELECT o.start_date INTO v_start_date
  FROM public.outings o WHERE o.id = p_outing_id
  FOR NO KEY UPDATE;
  IF v_start_date IS NOT NULL THEN
    RAISE EXCEPTION 'the date of the outing is already chosen' USING ERRCODE = '22023';
  END IF;

  v_days := ARRAY(
    SELECT DISTINCT (slot ->> 'day')::DATE FROM jsonb_array_elements(p_slots) AS slot
  );
  IF EXISTS (
    SELECT 1 FROM unnest(v_days) AS d
    WHERE (d < CURRENT_DATE OR d > CURRENT_DATE + INTERVAL '1 year')
      AND NOT EXISTS (
        SELECT 1 FROM public.outing_days od WHERE od.outing_id = p_outing_id AND od.day = d
      )
  ) THEN
    RAISE EXCEPTION 'a new day must be within a year from now' USING ERRCODE = '22023';
  END IF;

  v_left_days := ARRAY(
    SELECT DISTINCT a.day FROM public.outing_availabilities a
    WHERE a.outing_id = p_outing_id AND a.user_id = v_user AND NOT (a.day = ANY (v_days))
  );

  INSERT INTO public.outing_days (outing_id, day)
  SELECT p_outing_id, d FROM unnest(v_days) AS d
  ON CONFLICT (outing_id, day) DO NOTHING;

  PERFORM public.replace_outing_availabilities(p_outing_id, v_user, p_slots);

  -- A day that loses its last vote is no longer proposed.
  DELETE FROM public.outing_days od
  WHERE od.outing_id = p_outing_id
    AND od.day = ANY (v_left_days)
    AND NOT EXISTS (
      SELECT 1 FROM public.outing_availabilities a
      WHERE a.outing_id = p_outing_id AND a.day = od.day
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.outing_activities a
      WHERE a.outing_id = p_outing_id AND a.day = od.day
    );
END;
$$;

COMMENT ON FUNCTION public.vote_outing_slots(UUID, JSONB) IS
  'Replaces the slots of the calling attendee, proposing the days that were not yet; refused once the date is chosen.';

REVOKE EXECUTE ON FUNCTION public.vote_outing_slots(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vote_outing_slots(UUID, JSONB) TO authenticated;
