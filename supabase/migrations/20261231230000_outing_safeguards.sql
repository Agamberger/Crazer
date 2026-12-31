-- ============================================================
-- Closes what the settings and the notifications of an outing let through.
--   - a private address only follows its owner: they bring it, and they come;
--   - whoever may change the hours, but not the day, keeps the outing on its day;
--   - delaying a step is changing the hours;
--   - a change is told however it is made, with its own hour, and never names a private address.
-- ============================================================

-- Private places ----------------------------------------------------------------------------
-- The owner has to come: an invitation without an answer, or declined, shares nothing.
CREATE OR REPLACE FUNCTION public.is_place_shared_with_me(p_place_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.places p
    JOIN (
      SELECT place_id, outing_id FROM public.outing_activities
      UNION ALL
      SELECT place_id, outing_id FROM public.outing_step_options
      UNION ALL
      SELECT place_id, outing_id FROM public.planned_outings
    ) used ON used.place_id = p.id
    JOIN public.outings o ON o.id = used.outing_id
    WHERE p.id = p_place_id
      AND (o.created_by = p.created_by OR EXISTS (
        SELECT 1 FROM public.outing_participants owner
        WHERE owner.outing_id = o.id AND owner.user_id = p.created_by
          AND owner.status IN ('accepted', 'maybe')
      ))
      AND (o.created_by = auth.uid() OR EXISTS (
        SELECT 1 FROM public.outing_participants me
        WHERE me.outing_id = o.id AND me.user_id = auth.uid() AND me.status <> 'declined'
      ))
  );
$$;

-- Once its owner brought it, the group makes a step of it, votes for it and keeps it.
CREATE FUNCTION public.check_private_place_owner()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.places p
    WHERE p.id = NEW.place_id AND NOT p.is_public AND p.created_by IS DISTINCT FROM auth.uid()
  ) THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.outing_activities
      WHERE outing_id = NEW.outing_id AND place_id = NEW.place_id
    UNION ALL
    SELECT 1 FROM public.outing_step_options
      WHERE outing_id = NEW.outing_id AND place_id = NEW.place_id
    UNION ALL
    SELECT 1 FROM public.planned_outings
      WHERE outing_id = NEW.outing_id AND place_id = NEW.place_id
  ) THEN
    RAISE EXCEPTION 'a private address is only brought by its owner' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
COMMENT ON FUNCTION public.check_private_place_owner() IS
  'A private place enters an outing through its owner only.';
REVOKE EXECUTE ON FUNCTION public.check_private_place_owner() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER outing_activities_check_private_place
  BEFORE INSERT OR UPDATE OF place_id ON public.outing_activities
  FOR EACH ROW WHEN (NEW.place_id IS NOT NULL)
  EXECUTE FUNCTION public.check_private_place_owner();
CREATE TRIGGER outing_step_options_check_private_place
  BEFORE INSERT OR UPDATE OF place_id ON public.outing_step_options
  FOR EACH ROW WHEN (NEW.place_id IS NOT NULL)
  EXECUTE FUNCTION public.check_private_place_owner();
CREATE TRIGGER planned_outings_check_private_place
  BEFORE INSERT OR UPDATE OF place_id ON public.planned_outings
  FOR EACH ROW WHEN (NEW.place_id IS NOT NULL)
  EXECUTE FUNCTION public.check_private_place_owner();

DROP FUNCTION public.outing_map_places(UUID);
CREATE FUNCTION public.outing_map_places(p_outing_id UUID)
RETURNS TABLE (
  id              UUID,
  name            TEXT,
  address         TEXT,
  category        public.place_category,
  google_place_id TEXT,
  latitude        DOUBLE PRECISION,
  longitude       DOUBLE PRECISION,
  is_public       BOOLEAN,
  is_mine         BOOLEAN
)
LANGUAGE sql STABLE
SET search_path = public, extensions
AS $$
  SELECT p.id, p.name, p.address, p.category,
    CASE WHEN p.source = 'google' THEN p.source_id END,
    ST_Y(p.location::geometry), ST_X(p.location::geometry), p.is_public,
    p.created_by IS NOT DISTINCT FROM auth.uid()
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
COMMENT ON FUNCTION public.outing_map_places(UUID) IS
  'Places of an outing the caller can read, with their position. is_public is false for an address shared with the group, is_mine true for the places the caller created.';
REVOKE ALL ON FUNCTION public.outing_map_places(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.outing_map_places(UUID) TO authenticated;

-- The day of the outing -----------------------------------------------------------------------
CREATE FUNCTION public.outing_day(p_date TIMESTAMPTZ)
RETURNS DATE
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$
  SELECT (p_date AT TIME ZONE 'Europe/Paris')::DATE;
$$;
COMMENT ON FUNCTION public.outing_day(TIMESTAMPTZ) IS
  'The day an outing takes place, in the time zone of its users (as lasts_until).';
REVOKE EXECUTE ON FUNCTION public.outing_day(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;

-- An outing in progress begins when the group leaves, whatever the day it was planned.
CREATE OR REPLACE FUNCTION public.lower_outing_start_date(
  p_outing_id UUID, p_earliest TIMESTAMPTZ
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings;
BEGIN
  SELECT * INTO v_outing FROM public.outings WHERE id = p_outing_id;
  IF v_outing.start_date IS NULL OR v_outing.start_date <= p_earliest THEN
    RETURN;
  END IF;
  IF v_outing.status <> 'ongoing'
    AND public.outing_day(p_earliest) <> public.outing_day(v_outing.start_date)
    AND NOT public.can_choose_outing_day(p_outing_id)
  THEN
    RAISE EXCEPTION 'the day cannot be chosen by the caller' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('crazer.keep_steps', 'on', true);
  UPDATE public.outings SET start_date = p_earliest WHERE id = p_outing_id;
  PERFORM set_config('crazer.keep_steps', 'off', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.postpone_outing(p_outing_id UUID, p_start_date TIMESTAMPTZ)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_start_date TIMESTAMPTZ;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_edit_outing(p_outing_id) THEN
    RAISE EXCEPTION 'this programme cannot be changed by the caller' USING ERRCODE = '42501';
  END IF;

  SELECT start_date INTO v_start_date FROM public.outings WHERE id = p_outing_id FOR UPDATE;
  -- Further away, it is another day: set_outing_date, for those who choose the day.
  IF v_start_date IS NULL OR p_start_date IS NULL
    OR p_start_date <= v_start_date OR p_start_date > v_start_date + INTERVAL '23 hours'
  THEN
    RAISE EXCEPTION 'an outing is only postponed within its day' USING ERRCODE = '22023';
  END IF;
  IF public.outing_day(p_start_date) <> public.outing_day(v_start_date)
    AND NOT public.can_choose_outing_day(p_outing_id)
  THEN
    RAISE EXCEPTION 'the day cannot be chosen by the caller' USING ERRCODE = '42501';
  END IF;

  UPDATE public.outings SET start_date = p_start_date WHERE id = p_outing_id;
  PERFORM public.notify_outing_hours(p_outing_id, 'a décalé le rendez-vous de', p_start_date);
END;
$$;

-- The hours -------------------------------------------------------------------------------------
-- A private address put back to a vote leaves its name as the question of the step.
CREATE OR REPLACE FUNCTION public.notified_step_name(p_step public.planned_outings)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT shown.name
     WHERE NOT EXISTS (
       SELECT 1 FROM public.outing_step_options o
       JOIN public.places p ON p.id = o.place_id
       WHERE o.step_id = p_step.id AND NOT p.is_public
         AND lower(btrim(o.title)) = lower(left(btrim(shown.name), 120))
     )),
    'Adresse privée')
  FROM (
    SELECT CASE
      WHEN EXISTS (SELECT 1 FROM public.places p WHERE p.id = p_step.place_id AND NOT p.is_public)
        THEN p_step.question_title
      ELSE p_step.title
    END AS name
  ) AS shown;
$$;

-- Called once the steps have their new hours.
CREATE FUNCTION public.notify_moved_steps(p_outing_id UUID, p_step_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step public.planned_outings;
BEGIN
  IF cardinality(p_step_ids) = 1 THEN
    SELECT * INTO v_step FROM public.planned_outings WHERE id = p_step_ids[1];
    PERFORM public.notify_outing_hours(
      p_outing_id,
      'a changé l''heure de « ' || public.notified_step_name(v_step) || ' » dans',
      v_step.scheduled_for
    );
  ELSIF cardinality(p_step_ids) > 1 THEN
    PERFORM public.notify_outing_hours(p_outing_id, 'a changé des heures dans');
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_moved_steps(UUID, UUID[]) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.reschedule_outing_steps(p_outing_id UUID, p_steps JSONB)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step JSONB;
  v_earliest TIMESTAMPTZ;
  v_duration INTEGER;
  v_moved UUID[];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_edit_outing(p_outing_id) THEN
    RAISE EXCEPTION 'this programme cannot be changed by the caller' USING ERRCODE = '42501';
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
  v_moved := ARRAY(
    SELECT p.id FROM jsonb_array_elements(p_steps) AS s
    JOIN public.planned_outings p ON p.id = (s ->> 'id')::UUID
    WHERE p.started_at IS NULL AND p.finished_at IS NULL
      AND p.scheduled_for <> (s ->> 'scheduled_for')::TIMESTAMPTZ
  );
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

  PERFORM public.notify_moved_steps(p_outing_id, v_moved);
END;
$$;

CREATE OR REPLACE FUNCTION public.delay_outing_step(p_step_id UUID, p_minutes INTEGER)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing_id UUID;
  v_delayed public.planned_outings%ROWTYPE;
  v_step RECORD;
  v_cursor TIMESTAMPTZ;
  v_moved UUID[] := '{}';
BEGIN
  SELECT outing_id INTO v_outing_id FROM public.planned_outings WHERE id = p_step_id;
  PERFORM public.lock_live_outing(v_outing_id, 'ongoing');
  IF NOT public.can_edit_outing(v_outing_id) THEN
    RAISE EXCEPTION 'this programme cannot be changed by the caller' USING ERRCODE = '42501';
  END IF;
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
    v_moved := v_moved || v_step.id;
    v_cursor := v_cursor + make_interval(mins => GREATEST(COALESCE(v_step.duration_min, 60), 1));
  END LOOP;

  PERFORM public.notify_moved_steps(v_outing_id, v_moved);
END;
$$;

-- A step changed in its details, without any RPC: those tell what they do themselves, and run as
-- their owner rather than as `authenticated`.
CREATE FUNCTION public.notify_step_edited()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings;
  v_is_off BOOLEAN := NEW.status = 'cancelled';
BEGIN
  IF NEW.finished_at IS NOT NULL THEN
    RETURN NULL;
  END IF;
  IF v_is_off <> (OLD.status = 'cancelled') THEN
    SELECT * INTO v_outing FROM public.outings WHERE id = NEW.outing_id;
    PERFORM public.notify_outing_attendees(
      v_outing,
      'outing_change',
      'Le programme change',
      CASE WHEN v_is_off THEN 'a annulé « ' ELSE 'a remis « ' END
        || public.notified_step_name(NEW) || ' » dans « ' || v_outing.title || ' ».',
      'step:' || NEW.id
    );
  ELSIF NOT v_is_off AND NEW.started_at IS NULL AND NEW.scheduled_for <> OLD.scheduled_for THEN
    PERFORM public.notify_moved_steps(NEW.outing_id, ARRAY[NEW.id]);
  END IF;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_step_edited() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER planned_outings_notify_edited
  AFTER UPDATE OF scheduled_for, status ON public.planned_outings
  FOR EACH ROW
  WHEN (current_user = 'authenticated' AND (NEW.scheduled_for IS DISTINCT FROM OLD.scheduled_for
    OR NEW.status IS DISTINCT FROM OLD.status))
  EXECUTE FUNCTION public.notify_step_edited();

-- The options of a step, which tell whether its name is private, are gone right after it.
CREATE OR REPLACE FUNCTION public.notify_step_change()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step public.planned_outings;
  v_outing public.outings;
  v_in TEXT;
  v_name TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_step := OLD;
  ELSE
    v_step := NEW;
  END IF;
  -- Gone with its outing: there is no programme any more.
  SELECT * INTO v_outing FROM public.outings WHERE id = v_step.outing_id;
  IF NOT FOUND OR v_step.finished_at IS NOT NULL THEN
    RETURN v_step;
  END IF;
  v_in := '« ' || v_outing.title || ' ».';
  v_name := '« ' || public.notified_step_name(v_step) || ' »';

  IF TG_OP = 'INSERT' THEN
    PERFORM public.notify_outing_attendees(v_outing, 'outing_change', 'Du nouveau au programme',
      'a ajouté ' || v_name || ' à ' || v_in, 'added', 'a ajouté des étapes à ' || v_in);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.notify_outing_attendees(v_outing, 'outing_change', 'Le programme change',
      'a retiré ' || v_name || ' de ' || v_in, 'removed', 'a retiré des étapes de ' || v_in);
  ELSIF NEW.choice_status = 'decided' AND NEW.decided_option_id IS NOT NULL THEN
    PERFORM public.notify_outing_attendees(v_outing, 'outing_change', 'Le lieu est choisi',
      'a gardé ' || v_name || ' pour ' || v_in, 'step:' || NEW.id);
  ELSIF NEW.choice_status = 'split' AND OLD.choice_status IS DISTINCT FROM 'split' THEN
    PERFORM public.notify_outing_attendees(v_outing, 'outing_change', 'On se sépare',
      'propose plusieurs groupes pour ' || v_name || ' dans ' || v_in, 'step:' || NEW.id);
  ELSIF NEW.choice_status = 'open' AND OLD.choice_status IS DISTINCT FROM 'open' THEN
    PERFORM public.notify_outing_attendees(v_outing, 'outing_change', 'À toi de voter',
      'propose un ' || CASE WHEN OLD.place_id IS NULL THEN '' ELSE 'autre ' END
        || 'lieu pour ' || v_name || ' dans ' || v_in, 'step:' || NEW.id);
  END IF;
  RETURN v_step;
END;
$$;
DROP TRIGGER planned_outings_notify ON public.planned_outings;
CREATE TRIGGER planned_outings_notify
  AFTER INSERT ON public.planned_outings
  FOR EACH ROW EXECUTE FUNCTION public.notify_step_change();
CREATE TRIGGER planned_outings_notify_removed
  BEFORE DELETE ON public.planned_outings
  FOR EACH ROW EXECUTE FUNCTION public.notify_step_change();

-- The outing is called off, or on again, without being deleted ----------------------------------
CREATE FUNCTION public.notify_outing_called_off()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings := NEW;
  v_is_off BOOLEAN := NEW.status = 'cancelled';
BEGIN
  -- Nobody is told about an outing that is over: it was not when it was called off.
  IF v_is_off THEN
    v_outing.status := OLD.status;
  END IF;
  PERFORM public.notify_outing_attendees(
    v_outing,
    'outing_change',
    CASE WHEN v_is_off THEN 'Sortie annulée' ELSE 'C''est reparti !' END,
    CASE WHEN v_is_off THEN 'a annulé « ' ELSE 'a relancé « ' END || NEW.title || ' ».',
    'status'
  );
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_outing_called_off() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER outings_notify_called_off
  AFTER UPDATE OF status ON public.outings
  FOR EACH ROW
  WHEN ((NEW.status = 'cancelled') IS DISTINCT FROM (OLD.status = 'cancelled'))
  EXECUTE FUNCTION public.notify_outing_called_off();
