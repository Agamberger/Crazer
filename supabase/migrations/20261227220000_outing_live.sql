-- ============================================================
-- Migration: outing_live
-- Description: an outing lived together, step by step.
--   outings.status           : `ongoing` once started, `done` once finished
--   planned_outings.started_at / finished_at : done (both), in progress (started only), to come
--   planned_outings.ended_outing : the step the outing ended with, in progress again if it goes on
--   outing_presences         : where each attendee is (on the way, here, gone home)
-- Any attendee moves the outing forward; the organizer finishes it (anybody once the organizer
-- went home, or once it was forgotten). Clients only read these columns and this table; every write goes through the RPCs.
-- Tests : supabase/tests/database/outing_live.test.sql
-- ============================================================

ALTER TABLE public.planned_outings
  ADD COLUMN started_at TIMESTAMPTZ,
  ADD COLUMN finished_at TIMESTAMPTZ,
  ADD COLUMN ended_outing BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT planned_outings_finished_after_started
    CHECK (finished_at IS NULL OR finished_at >= started_at AND started_at IS NOT NULL);
CREATE UNIQUE INDEX planned_outings_one_in_progress
  ON public.planned_outings (outing_id)
  WHERE started_at IS NOT NULL AND finished_at IS NULL;

CREATE TABLE public.outing_presences (
  outing_id UUID NOT NULL REFERENCES public.outings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (outing_id, user_id),
  CONSTRAINT outing_presences_status_check CHECK (status IN ('on_the_way', 'here', 'left'))
);
CREATE INDEX outing_presences_user_id_idx ON public.outing_presences (user_id);

ALTER TABLE public.outing_presences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Membres peuvent lire les présences" ON public.outing_presences
  FOR SELECT TO authenticated USING (public.is_outing_member(outing_id));
REVOKE ALL ON public.outing_presences FROM anon, authenticated;
GRANT SELECT ON public.outing_presences TO authenticated;

ALTER TABLE public.outing_presences REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.outing_presences;

-- ============================================================
-- Internal: locks and returns the outing, for one of its attendees
-- ============================================================
CREATE FUNCTION public.lock_live_outing(p_outing_id UUID, p_status public.outing_status)
RETURNS public.outings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_outing FROM public.outings WHERE id = p_outing_id FOR UPDATE;
  IF NOT FOUND OR NOT public.is_outing_attendee(p_outing_id) THEN
    RAISE EXCEPTION 'outing not found' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NOT NULL AND v_outing.status <> p_status THEN
    RAISE EXCEPTION 'the outing is not %', p_status USING ERRCODE = '22023';
  END IF;
  RETURN v_outing;
END;
$$;

-- Internal: only the organizer ends or resumes an outing, unless they went home
-- or forgot it: a day after its start (two weeks for holidays, see isForgottenOuting in the app).
CREATE FUNCTION public.assert_can_end_outing(p_outing public.outings)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_outing.created_by <> auth.uid()
    AND COALESCE(p_outing.start_date > now() - CASE WHEN p_outing.outing_type = 'holidays'
      THEN INTERVAL '14 days' ELSE INTERVAL '24 hours' END, true)
    AND NOT EXISTS (
    SELECT 1 FROM public.outing_presences
    WHERE outing_id = p_outing.id AND user_id = p_outing.created_by AND status = 'left'
  ) THEN
    RAISE EXCEPTION 'only the organizer can end the outing' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- Internal: the step in progress is done, p_step_id begins, and everybody goes there.
CREATE FUNCTION public.move_outing_to_step(p_outing_id UUID, p_step_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.planned_outings SET finished_at = clock_timestamp()
  WHERE outing_id = p_outing_id AND started_at IS NOT NULL AND finished_at IS NULL;
  -- The real time replaces the planned one, so that every screen shows the same programme.
  UPDATE public.planned_outings SET started_at = clock_timestamp(), scheduled_for = clock_timestamp()
  WHERE id = p_step_id;
  UPDATE public.outing_presences SET status = 'on_the_way', updated_at = now()
  WHERE outing_id = p_outing_id AND status = 'here';
$$;

-- ============================================================
-- start_outing : « C'est parti ». The outing begins now, with its first step.
-- Does nothing when someone else has just started it.
-- ============================================================
CREATE FUNCTION public.start_outing(p_outing_id UUID)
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

  PERFORM public.lower_outing_start_date(p_outing_id, now());
  UPDATE public.outings
  SET status = 'ongoing', start_date = COALESCE(start_date, now())
  WHERE id = p_outing_id;

  SELECT id INTO v_step_id FROM public.planned_outings
  WHERE outing_id = p_outing_id AND status <> 'cancelled' AND started_at IS NULL
  ORDER BY scheduled_for, created_at, id LIMIT 1;
  IF FOUND THEN
    PERFORM public.move_outing_to_step(p_outing_id, v_step_id);
  END IF;
END;
$$;

-- ============================================================
-- start_outing_step : « On y va ». Finishes the step in progress.
-- ============================================================
CREATE FUNCTION public.start_outing_step(p_step_id UUID)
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
  IF v_step.status = 'cancelled' OR v_step.finished_at IS NOT NULL THEN
    RAISE EXCEPTION 'this step is over' USING ERRCODE = '22023';
  END IF;
  -- Two people tapped at the same time: already there.
  IF v_step.started_at IS NULL THEN
    PERFORM public.move_outing_to_step(v_outing_id, p_step_id);
  END IF;
END;
$$;

-- ============================================================
-- delay_outing_step : pushes a step to come (from now when it is already late), and the next ones only as much as it reaches them
-- ============================================================
CREATE FUNCTION public.delay_outing_step(p_step_id UUID, p_minutes INTEGER)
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
    WHERE outing_id = v_outing_id AND status <> 'cancelled' AND started_at IS NULL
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
-- set_outing_presence : « J'y suis », « Je rentre », « Je reviens ». « J'y suis » names the step the
-- user sees: on a page not refreshed yet, the group may have left it.
-- ============================================================
CREATE FUNCTION public.set_outing_presence(
  p_outing_id UUID,
  p_status TEXT,
  p_step_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.lock_live_outing(p_outing_id, 'ongoing');
  IF p_step_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.planned_outings
    WHERE id = p_step_id AND outing_id = p_outing_id
      AND started_at IS NOT NULL AND finished_at IS NULL
  ) THEN
    RAISE EXCEPTION 'the group is not at this step' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.outing_presences (outing_id, user_id, status)
  VALUES (p_outing_id, auth.uid(), p_status)
  ON CONFLICT (outing_id, user_id)
    DO UPDATE SET status = EXCLUDED.status, updated_at = now();
END;
$$;

-- ============================================================
-- finish_outing / resume_outing : « Finir la sortie », « En fait, on continue »
-- ============================================================
-- However the outing ends (here, or from its status), the step in progress is done; when it goes
-- on after all, that same step is in progress again.
CREATE FUNCTION public.follow_outing_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IN ('done', 'cancelled') THEN
    UPDATE public.planned_outings SET finished_at = clock_timestamp(), ended_outing = true
    WHERE outing_id = NEW.id AND started_at IS NOT NULL AND finished_at IS NULL;
  ELSE
    UPDATE public.planned_outings
    SET ended_outing = false,
        finished_at = CASE WHEN NEW.status = 'ongoing' AND status <> 'cancelled'
          THEN NULL ELSE finished_at END
    WHERE outing_id = NEW.id AND ended_outing;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER outings_follow_status
  AFTER UPDATE OF status ON public.outings
  FOR EACH ROW
  WHEN (NEW.status IS DISTINCT FROM OLD.status)
  EXECUTE FUNCTION public.follow_outing_status();

CREATE FUNCTION public.finish_outing(p_outing_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.assert_can_end_outing(public.lock_live_outing(p_outing_id, 'ongoing'));
  UPDATE public.outings SET status = 'done' WHERE id = p_outing_id;
END;
$$;

CREATE FUNCTION public.resume_outing(p_outing_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.assert_can_end_outing(public.lock_live_outing(p_outing_id, 'done'));
  UPDATE public.outings SET status = 'ongoing' WHERE id = p_outing_id;
END;
$$;

-- ============================================================
-- Planning of the day: what has started stays where it is (only the length of the step in
-- progress can change), and adding something earlier does not move the rest of the programme.
-- ============================================================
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

CREATE OR REPLACE FUNCTION public.lower_outing_start_date(p_outing_id UUID, p_earliest TIMESTAMPTZ)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM set_config('crazer.keep_steps', 'on', true);
  UPDATE public.outings
  SET start_date = p_earliest
  WHERE id = p_outing_id AND start_date IS NOT NULL AND start_date > p_earliest;
  PERFORM set_config('crazer.keep_steps', 'off', true);
END;
$$;

-- Same trigger, silent while the date only makes room for an earlier step.
DROP TRIGGER outings_align_planned_outings ON public.outings;
CREATE TRIGGER outings_align_planned_outings
  AFTER UPDATE OF start_date ON public.outings
  FOR EACH ROW
  WHEN (NEW.start_date IS NOT NULL AND NEW.start_date IS DISTINCT FROM OLD.start_date
    AND current_setting('crazer.keep_steps', true) IS DISTINCT FROM 'on')
  EXECUTE FUNCTION public.align_planned_outings_with_start_date();

REVOKE EXECUTE ON FUNCTION
  public.lock_live_outing(UUID, public.outing_status),
  public.assert_can_end_outing(public.outings),
  public.follow_outing_status(),
  public.move_outing_to_step(UUID, UUID)
FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION
  public.start_outing(UUID),
  public.start_outing_step(UUID),
  public.delay_outing_step(UUID, INTEGER),
  public.set_outing_presence(UUID, TEXT, UUID),
  public.finish_outing(UUID),
  public.resume_outing(UUID)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.start_outing(UUID),
  public.start_outing_step(UUID),
  public.delay_outing_step(UUID, INTEGER),
  public.set_outing_presence(UUID, TEXT, UUID),
  public.finish_outing(UUID),
  public.resume_outing(UUID)
TO authenticated;
