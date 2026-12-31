-- ============================================================
-- Migration: outing_live_fixes
-- Description:
--   * an outing set « en cours » by hand before its date : its steps can start
--   * back to « planifiée » or « brouillon » : nothing is in progress any more
--   * a step the group skips (« passée ») is neither started nor delayed
--     its wish can be placed again, and its place leaves the map
--   * choosing an option, placing an activity and ordering the steps lock the outing before the
--     steps, as moving the outing does (no deadlock)
--   * started by mistake, then back to « planifiée » : the planned date and time come back
--   * set « en cours » by hand without a date : it begins now
--   * « en fait, on continue » : only for a day (two weeks for holidays)
-- Tests : supabase/tests/database/outing_live.test.sql
-- ============================================================

-- Times replaced by the real ones when an outing or a step starts, given back after a false start.
-- step_id NULL: the date of the outing itself (planned_at NULL when it had none).
-- Internal: written by the functions below only, never read by the clients (RLS without policy).
CREATE TABLE public.outing_planned_times (
  outing_id UUID NOT NULL REFERENCES public.outings(id) ON DELETE CASCADE,
  step_id UUID REFERENCES public.planned_outings(id) ON DELETE CASCADE,
  planned_at TIMESTAMPTZ,
  UNIQUE NULLS NOT DISTINCT (outing_id, step_id)
);
CREATE INDEX outing_planned_times_step_id_idx ON public.outing_planned_times (step_id);
ALTER TABLE public.outing_planned_times ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.outing_planned_times FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.move_outing_to_step(p_outing_id UUID, p_step_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.planned_outings SET finished_at = clock_timestamp()
  WHERE outing_id = p_outing_id AND started_at IS NOT NULL AND finished_at IS NULL;
  -- The real time replaces the planned one, so that every screen shows the same programme. The
  -- planned one is kept aside, in case the outing was started by mistake.
  INSERT INTO public.outing_planned_times (outing_id, step_id, planned_at)
  SELECT outing_id, id, scheduled_for FROM public.planned_outings WHERE id = p_step_id
  ON CONFLICT (outing_id, step_id) DO UPDATE SET planned_at = EXCLUDED.planned_at;
  UPDATE public.planned_outings SET started_at = clock_timestamp(), scheduled_for = clock_timestamp()
  WHERE id = p_step_id;
  UPDATE public.outing_presences SET status = 'on_the_way', updated_at = now()
  WHERE outing_id = p_outing_id AND status = 'here';
$$;

CREATE OR REPLACE FUNCTION public.start_outing(p_outing_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings%ROWTYPE;
  v_step_id UUID;
BEGIN
  v_outing := public.lock_live_outing(p_outing_id, NULL);
  IF v_outing.status = 'ongoing' THEN
    RETURN;
  END IF;
  IF v_outing.status NOT IN ('draft', 'planned') THEN
    RAISE EXCEPTION 'this outing is over' USING ERRCODE = '22023';
  END IF;

  -- First, so that follow_outing_status keeps the planned date (and gives one if there is none).
  UPDATE public.outings SET status = 'ongoing' WHERE id = p_outing_id;
  PERFORM public.lower_outing_start_date(p_outing_id, now());

  SELECT id INTO v_step_id FROM public.planned_outings
  WHERE outing_id = p_outing_id AND status NOT IN ('cancelled', 'skipped') AND started_at IS NULL
  ORDER BY scheduled_for, created_at, id LIMIT 1;
  IF FOUND THEN
    PERFORM public.move_outing_to_step(p_outing_id, v_step_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.start_outing_step(p_step_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing_id UUID;
  v_step public.planned_outings%ROWTYPE;
BEGIN
  SELECT outing_id INTO v_outing_id FROM public.planned_outings WHERE id = p_step_id;
  PERFORM public.lock_live_outing(v_outing_id, 'ongoing');
  SELECT * INTO v_step FROM public.planned_outings WHERE id = p_step_id FOR UPDATE;
  IF v_step.status IN ('cancelled', 'skipped') OR v_step.finished_at IS NOT NULL THEN
    RAISE EXCEPTION 'this step is over' USING ERRCODE = '22023';
  END IF;
  -- Two people tapped at the same time: already there.
  IF v_step.started_at IS NULL THEN
    -- Set « en cours » by hand before its date, the outing begins now.
    PERFORM public.lower_outing_start_date(v_outing_id, now());
    PERFORM public.move_outing_to_step(v_outing_id, p_step_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.delay_outing_step(p_step_id UUID, p_minutes INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing_id UUID;
  v_delayed public.planned_outings%ROWTYPE;
  v_step RECORD;
  v_cursor TIMESTAMPTZ;
BEGIN
  SELECT outing_id INTO v_outing_id FROM public.planned_outings WHERE id = p_step_id;
  PERFORM public.lock_live_outing(v_outing_id, 'ongoing');
  IF p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 240 THEN
    RAISE EXCEPTION 'delay must be between 1 and 240 minutes' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_delayed FROM public.planned_outings WHERE id = p_step_id FOR UPDATE;
  IF v_delayed.status = 'cancelled' OR v_delayed.started_at IS NOT NULL THEN
    RAISE EXCEPTION 'this step has already started' USING ERRCODE = '22023';
  END IF;

  v_cursor := GREATEST(v_delayed.scheduled_for, now()) + make_interval(mins => p_minutes);
  FOR v_step IN
    SELECT id, scheduled_for, duration_min FROM public.planned_outings
    WHERE outing_id = v_outing_id AND status NOT IN ('cancelled', 'skipped') AND started_at IS NULL
      AND (scheduled_for, created_at, id)
        >= (v_delayed.scheduled_for, v_delayed.created_at, v_delayed.id)
    ORDER BY scheduled_for, created_at, id
  LOOP
    EXIT WHEN v_step.scheduled_for >= v_cursor;
    UPDATE public.planned_outings SET scheduled_for = v_cursor WHERE id = v_step.id;
    v_cursor := v_cursor + make_interval(mins => GREATEST(COALESCE(v_step.duration_min, 60), 1));
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.follow_outing_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_planned TIMESTAMPTZ;
BEGIN
  IF OLD.status IN ('draft', 'planned') AND NEW.status NOT IN ('draft', 'planned') THEN
    INSERT INTO public.outing_planned_times (outing_id, step_id, planned_at)
    VALUES (NEW.id, NULL, NEW.start_date)
    ON CONFLICT (outing_id, step_id) DO UPDATE SET planned_at = EXCLUDED.planned_at;
  END IF;

  IF NEW.status IN ('done', 'cancelled') THEN
    UPDATE public.planned_outings SET finished_at = clock_timestamp(), ended_outing = true
    WHERE outing_id = NEW.id AND started_at IS NOT NULL AND finished_at IS NULL;
  ELSIF NEW.status = 'ongoing' THEN
    UPDATE public.planned_outings
    SET ended_outing = false,
        finished_at = CASE WHEN status <> 'cancelled' THEN NULL ELSE finished_at END
    WHERE outing_id = NEW.id AND ended_outing;
    -- Set « en cours » by hand without a date.
    UPDATE public.outings SET start_date = now() WHERE id = NEW.id AND start_date IS NULL;
  ELSE
    -- Started by mistake: the step in progress (or the one it ended with) is to come again.
    UPDATE public.planned_outings
    SET started_at = NULL, finished_at = NULL, ended_outing = false,
        -- A date chosen in the same update has already moved the steps.
        scheduled_for = CASE WHEN NEW.start_date IS DISTINCT FROM OLD.start_date THEN scheduled_for
          ELSE COALESCE((SELECT t.planned_at FROM public.outing_planned_times t
            WHERE t.step_id = planned_outings.id), scheduled_for) END
    WHERE outing_id = NEW.id AND started_at IS NOT NULL AND (finished_at IS NULL OR ended_outing);
    DELETE FROM public.outing_presences WHERE outing_id = NEW.id;

    -- The planned date too, unless the group has really done a step.
    SELECT planned_at INTO v_planned FROM public.outing_planned_times
    WHERE outing_id = NEW.id AND step_id IS NULL;
    IF FOUND AND NEW.start_date IS NOT DISTINCT FROM OLD.start_date AND NOT EXISTS (
      SELECT 1 FROM public.planned_outings WHERE outing_id = NEW.id AND started_at IS NOT NULL
    ) THEN
      PERFORM set_config('crazer.keep_steps', 'on', true);
      -- Not after a step added meanwhile: no step is before the outing.
      UPDATE public.outings
      SET start_date = CASE WHEN v_planned IS NOT NULL THEN LEAST(v_planned, (
        SELECT min(scheduled_for) FROM public.planned_outings WHERE outing_id = NEW.id)) END
      WHERE id = NEW.id;
      PERFORM set_config('crazer.keep_steps', 'off', true);
    END IF;
    DELETE FROM public.outing_planned_times WHERE outing_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

-- The outing first, then its step: every RPC takes the locks in the same order.
CREATE OR REPLACE FUNCTION public.lock_outing_step(p_step_id UUID, p_organizer_only BOOLEAN)
RETURNS public.planned_outings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step public.planned_outings%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  PERFORM 1 FROM public.outings
  WHERE id = (SELECT outing_id FROM public.planned_outings WHERE id = p_step_id)
  FOR KEY SHARE;
  SELECT * INTO v_step FROM public.planned_outings WHERE id = p_step_id FOR UPDATE;
  -- Same answer for a missing step and for a step of someone else's outing.
  IF NOT FOUND OR NOT public.is_outing_attendee(v_step.outing_id) THEN
    RAISE EXCEPTION 'step not found' USING ERRCODE = '42501';
  END IF;
  IF p_organizer_only AND NOT public.is_outing_organizer(v_step.outing_id, auth.uid()) THEN
    RAISE EXCEPTION 'only the organizer can decide' USING ERRCODE = '42501';
  END IF;
  RETURN v_step;
END;
$$;

-- « En fait, on continue » : same period as a forgotten outing (isLongPast in the app).
CREATE OR REPLACE FUNCTION public.resume_outing(p_outing_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings%ROWTYPE;
BEGIN
  v_outing := public.lock_live_outing(p_outing_id, 'done');
  PERFORM public.assert_can_end_outing(v_outing);
  IF v_outing.start_date <= now() - (CASE WHEN v_outing.outing_type = 'holidays'
    THEN INTERVAL '14 days' ELSE INTERVAL '24 hours' END) THEN
    RAISE EXCEPTION 'this outing is long over' USING ERRCODE = '22023';
  END IF;
  UPDATE public.outings SET status = 'ongoing' WHERE id = p_outing_id;
END;
$$;

-- ============================================================
-- Placing an activity and ordering the steps: outing locked first, skipped steps left aside
-- ============================================================
DROP INDEX public.planned_outings_one_step_per_activity;
CREATE UNIQUE INDEX planned_outings_one_step_per_activity
  ON public.planned_outings (activity_id)
  WHERE activity_id IS NOT NULL AND status <> 'cancelled'
    AND (status <> 'skipped' OR started_at IS NOT NULL);

CREATE OR REPLACE FUNCTION public.place_outing_activity(
  p_activity_id UUID,
  p_scheduled_for TIMESTAMPTZ,
  p_duration_min INTEGER
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_activity public.outing_activities%ROWTYPE;
  v_step RECORD;
  v_cursor TIMESTAMPTZ;
  v_step_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF p_scheduled_for IS NULL THEN
    RAISE EXCEPTION 'scheduled_for is required' USING ERRCODE = '22023';
  END IF;
  IF p_duration_min IS NULL OR p_duration_min NOT BETWEEN 1 AND 1440 THEN
    RAISE EXCEPTION 'duration must be between 1 and 1440 minutes' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_activity FROM public.outing_activities WHERE id = p_activity_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'activity not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.is_outing_attendee(v_activity.outing_id) THEN
    RAISE EXCEPTION 'only an attendee can place an activity' USING ERRCODE = '42501';
  END IF;
  -- The outing first, then its steps, as every RPC that moves them.
  PERFORM 1 FROM public.outings WHERE id = v_activity.outing_id FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM public.planned_outings
    WHERE activity_id = p_activity_id AND status <> 'cancelled'
      AND (status <> 'skipped' OR started_at IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'activity already placed' USING ERRCODE = '23505';
  END IF;

  v_cursor := p_scheduled_for + make_interval(mins => p_duration_min);
  FOR v_step IN
    SELECT id, scheduled_for, duration_min
    FROM public.planned_outings
    WHERE outing_id = v_activity.outing_id
      AND status NOT IN ('cancelled', 'skipped')
      AND scheduled_for >= p_scheduled_for
    ORDER BY scheduled_for, created_at
  LOOP
    EXIT WHEN v_step.scheduled_for >= v_cursor;
    UPDATE public.planned_outings SET scheduled_for = v_cursor WHERE id = v_step.id;
    v_cursor := v_cursor + make_interval(mins => GREATEST(coalesce(v_step.duration_min, 60), 1));
  END LOOP;

  PERFORM public.lower_outing_start_date(v_activity.outing_id, p_scheduled_for);

  INSERT INTO public.planned_outings (
    outing_id, activity_id, place_id, title, notes, scheduled_for, duration_min, status, created_by
  )
  VALUES (
    v_activity.outing_id, v_activity.id, v_activity.place_id, v_activity.title, v_activity.note,
    p_scheduled_for, p_duration_min, 'pending', auth.uid()
  )
  RETURNING id INTO v_step_id;

  RETURN v_step_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.reschedule_outing_steps(p_outing_id UUID, p_steps JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step JSONB;
  v_earliest TIMESTAMPTZ;
  v_duration INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.is_outing_organizer(p_outing_id, auth.uid()) THEN
    RAISE EXCEPTION 'only the organizer can reschedule the steps' USING ERRCODE = '42501';
  END IF;
  -- The outing first, then its steps, as every RPC that moves them.
  PERFORM 1 FROM public.outings WHERE id = p_outing_id FOR UPDATE;
  IF p_steps IS NULL OR jsonb_typeof(p_steps) <> 'array' THEN
    RAISE EXCEPTION 'steps must be a JSON array' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_steps) AS s
    WHERE NOT EXISTS (
      SELECT 1 FROM public.planned_outings p
      WHERE p.id = (s ->> 'id')::UUID AND p.outing_id = p_outing_id
    )
  ) THEN
    RAISE EXCEPTION 'every step must belong to the outing' USING ERRCODE = '22023';
  END IF;

  SELECT min((s ->> 'scheduled_for')::TIMESTAMPTZ) INTO v_earliest
  FROM jsonb_array_elements(p_steps) AS s
  JOIN public.planned_outings p ON p.id = (s ->> 'id')::UUID
  WHERE p.started_at IS NULL;
  IF v_earliest IS NOT NULL THEN
    PERFORM public.lower_outing_start_date(p_outing_id, v_earliest);
  END IF;

  FOR v_step IN SELECT * FROM jsonb_array_elements(p_steps) LOOP
    IF v_step ->> 'scheduled_for' IS NULL THEN
      RAISE EXCEPTION 'scheduled_for is required' USING ERRCODE = '22023';
    END IF;
    v_duration := (v_step ->> 'duration_min')::INTEGER;
    IF v_duration IS NOT NULL AND v_duration NOT BETWEEN 1 AND 1440 THEN
      RAISE EXCEPTION 'duration must be between 1 and 1440 minutes' USING ERRCODE = '22023';
    END IF;

    UPDATE public.planned_outings
    SET scheduled_for = CASE WHEN started_at IS NULL
          THEN (v_step ->> 'scheduled_for')::TIMESTAMPTZ ELSE scheduled_for END,
        duration_min = coalesce(v_duration, duration_min)
    WHERE id = (v_step ->> 'id')::UUID AND finished_at IS NULL;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.outing_map_places(p_outing_id UUID)
RETURNS TABLE (
  id UUID,
  name TEXT,
  address TEXT,
  category public.place_category,
  google_place_id TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT p.id, p.name, p.address, p.category,
    CASE WHEN p.source = 'google' THEN p.source_id END,
    ST_Y(p.location::geometry), ST_X(p.location::geometry)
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
