-- ============================================================
-- Fixes on outings: how long they last, steps already lived, votes on the days.
-- Tests: outing_live, outing_start_date_shift, outing_step_choices, outing_votes, outing_planning
-- (supabase/tests/database/)
-- ============================================================

-- ============================================================
-- 1. How long an outing lasts, the same for the database and the app
-- ============================================================

-- Computed field (`select=*,lasts_until`), read with the rights of the caller. Its argument has no
-- name: the type generator only recognises a computed field that way.
CREATE FUNCTION public.lasts_until(public.outings)
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE WHEN $1.start_date IS NOT NULL THEN GREATEST(
    $1.start_date,
    -- The end of the last step the group keeps.
    (SELECT max(s.scheduled_for + make_interval(mins => COALESCE(s.duration_min, 60)))
     FROM public.planned_outings s
     WHERE s.outing_id = $1.id AND s.status <> 'cancelled'
       AND (s.status <> 'skipped' OR s.started_at IS NOT NULL)),
    -- The days proposed in a row after the first one (a week-end). The others were alternatives.
    $1.start_date + make_interval(days => (
      SELECT count(*)::INTEGER
      FROM (
        SELECT d.day - ($1.start_date AT TIME ZONE 'Europe/Paris')::DATE AS distance,
          row_number() OVER (ORDER BY d.day) AS rank
        FROM public.outing_days d
        WHERE d.outing_id = $1.id AND d.day > ($1.start_date AT TIME ZONE 'Europe/Paris')::DATE
      ) AS next_days
      WHERE distance = rank
    )),
    CASE WHEN $1.outing_type = 'holidays' THEN $1.start_date + INTERVAL '13 days' END
  ) END;
$$;

COMMENT ON FUNCTION public.lasts_until(public.outings) IS
  'Last moment planned for an outing, NULL without a date.';

REVOKE EXECUTE ON FUNCTION public.lasts_until(public.outings) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lasts_until(public.outings) TO authenticated;

-- Same rule as `isLongPast` in the app.
CREATE FUNCTION public.is_outing_long_past(p_outing public.outings)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE(public.lasts_until(p_outing) <= now() - INTERVAL '24 hours', false);
$$;

REVOKE EXECUTE ON FUNCTION public.is_outing_long_past(public.outings)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.assert_can_end_outing(p_outing public.outings)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_outing.created_by <> auth.uid()
    AND NOT public.is_outing_long_past(p_outing)
    AND NOT EXISTS (
    SELECT 1 FROM public.outing_presences
    WHERE outing_id = p_outing.id AND user_id = p_outing.created_by AND status = 'left'
  ) THEN
    RAISE EXCEPTION 'only the organizer can end the outing' USING ERRCODE = '42501';
  END IF;
END;
$$;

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
  IF public.is_outing_long_past(v_outing) THEN
    RAISE EXCEPTION 'this outing is long over' USING ERRCODE = '22023';
  END IF;
  UPDATE public.outings SET status = 'ongoing' WHERE id = p_outing_id;
END;
$$;

-- ============================================================
-- 2. A step the group has started keeps its time
-- ============================================================

-- The steps that `follow_outing_status` is about to reset, in the same update, follow the date too.
CREATE OR REPLACE FUNCTION public.align_planned_outings_with_start_date()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_movable UUID[] := ARRAY(
    SELECT id FROM public.planned_outings
    WHERE outing_id = NEW.id
      AND (started_at IS NULL
        OR (NEW.status IN ('draft', 'planned') AND (finished_at IS NULL OR ended_outing)))
  );
  v_first TIMESTAMPTZ;
  v_cursor TIMESTAMPTZ := NEW.start_date;
  v_step RECORD;
BEGIN
  SELECT min(scheduled_for) INTO v_first FROM public.planned_outings
  WHERE id = ANY (v_movable) AND status <> 'cancelled';

  IF OLD.start_date IS NULL
    OR NEW.start_date - OLD.start_date NOT BETWEEN INTERVAL '-23 hours' AND INTERVAL '23 hours'
  THEN
    IF v_first < NEW.start_date OR v_first >= NEW.start_date + INTERVAL '24 hours' THEN
      UPDATE public.planned_outings
      SET scheduled_for = scheduled_for + (NEW.start_date - v_first)
      WHERE id = ANY (v_movable) AND status <> 'cancelled';
    END IF;
  ELSIF v_first < NEW.start_date THEN
    FOR v_step IN
      SELECT id, scheduled_for, COALESCE(duration_min, 60) AS duration_min
      FROM public.planned_outings
      WHERE id = ANY (v_movable) AND status <> 'cancelled'
      ORDER BY scheduled_for, created_at, id
    LOOP
      EXIT WHEN v_step.scheduled_for >= v_cursor;
      UPDATE public.planned_outings SET scheduled_for = v_cursor WHERE id = v_step.id;
      v_cursor := v_cursor + make_interval(mins => v_step.duration_min);
    END LOOP;
  END IF;

  -- No step to come, even cancelled, is before the outing (check_planned_outing_scheduled_for).
  UPDATE public.planned_outings SET scheduled_for = NEW.start_date
  WHERE id = ANY (v_movable) AND scheduled_for < NEW.start_date;
  RETURN NEW;
END;
$$;

-- A lived step can be before the date of the outing, changed since: only a new time is checked.
CREATE OR REPLACE FUNCTION public.check_planned_outing_scheduled_for()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_start_date TIMESTAMPTZ;
  v_found BOOLEAN;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.outing_id = OLD.outing_id AND NEW.scheduled_for = OLD.scheduled_for THEN
      RETURN NEW;
    END IF;
  END IF;

  SELECT o.start_date, TRUE INTO v_start_date, v_found
  FROM public.outings o
  WHERE o.id = NEW.outing_id;

  IF v_found IS NOT TRUE THEN
    RAISE EXCEPTION 'outing_id % introuvable', NEW.outing_id;
  END IF;

  -- Undated outing: any scheduled_for is accepted.
  IF v_start_date IS NOT NULL AND NEW.scheduled_for < v_start_date THEN
    RAISE EXCEPTION
      'scheduled_for (%) ne peut pas être antérieur à start_date de la sortie (%)',
      NEW.scheduled_for, v_start_date;
  END IF;

  RETURN NEW;
END;
$$;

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
      AND started_at IS NULL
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
  IF v_delayed.status IN ('cancelled', 'skipped') OR v_delayed.started_at IS NOT NULL THEN
    RAISE EXCEPTION 'this step is not to come' USING ERRCODE = '22023';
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

-- ============================================================
-- 3. The options of a step are closed once it is over
-- ============================================================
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
  IF v_step.finished_at IS NOT NULL OR v_step.status = 'cancelled'
    OR (v_step.status = 'skipped' AND v_step.started_at IS NULL)
  THEN
    RAISE EXCEPTION 'this step is over' USING ERRCODE = '22023';
  END IF;
  RETURN v_step;
END;
$$;

-- ============================================================
-- 4. A day proposed by the organizer stays without any vote
-- ============================================================
ALTER TABLE public.outing_days ADD COLUMN from_vote BOOLEAN NOT NULL DEFAULT false;
COMMENT ON COLUMN public.outing_days.from_vote IS
  'Proposed by a vote on the calendar: withdrawn with its last vote.';

CREATE OR REPLACE FUNCTION public.vote_outing_slots(p_outing_id UUID, p_slots JSONB)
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

  INSERT INTO public.outing_days (outing_id, day, from_vote)
  SELECT p_outing_id, d, true FROM unnest(v_days) AS d
  ON CONFLICT (outing_id, day) DO NOTHING;

  PERFORM public.replace_outing_availabilities(p_outing_id, v_user, p_slots);

  -- A day that loses its last vote is no longer proposed; only the organizer withdraws their own.
  DELETE FROM public.outing_days od
  WHERE od.outing_id = p_outing_id
    AND od.day = ANY (v_left_days)
    AND (od.from_vote OR public.is_outing_organizer(p_outing_id, v_user))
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

-- ============================================================
-- 5. Late arrival, for the versions of the app installed before the separate slots
-- ============================================================
CREATE FUNCTION public.set_my_outing_availability(
  p_outing_id UUID,
  p_day DATE,
  p_start TIME,
  p_end TIME
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.is_outing_attendee(p_outing_id) THEN
    RAISE EXCEPTION 'only an attendee can change their availability' USING ERRCODE = '42501';
  END IF;
  IF p_start IS NULL OR p_end IS NULL OR p_end <= p_start THEN
    RAISE EXCEPTION 'the slot must end after it starts' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.outing_days WHERE outing_id = p_outing_id AND day = p_day
  ) THEN
    RAISE EXCEPTION 'day % is not a candidate day of this outing', p_day USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.outing_availabilities
  WHERE outing_id = p_outing_id AND user_id = auth.uid() AND day = p_day;
  INSERT INTO public.outing_availabilities (outing_id, user_id, day, start_time, end_time)
  VALUES (p_outing_id, auth.uid(), p_day, p_start, p_end);
END;
$$;

COMMENT ON FUNCTION public.set_my_outing_availability(UUID, DATE, TIME, TIME) IS
  'Kept for older versions of the app: the current one calls set_my_outing_slots.';

REVOKE EXECUTE ON FUNCTION public.set_my_outing_availability(UUID, DATE, TIME, TIME)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_my_outing_availability(UUID, DATE, TIME, TIME)
  TO authenticated;
