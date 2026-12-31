-- ============================================================
-- What the guests of an outing may change, chosen by its organizer.
--   - guests_can_edit (on): the hours, the place kept for everybody, the steps removed;
--   - guests_can_choose_day (off): the day, and the days to choose from;
--   - guests_can_invite (off): their own friends, who then see the programme and its addresses.
-- A guest is somebody who comes, or maybe: a pending or declined invitation changes nothing.
-- Voting, proposing and adding a step stay open to every guest; the name, the description, the
-- settings and the deletion stay to the organizer. Any guest can remind somebody who has not
-- answered, still once a day.
-- ============================================================

ALTER TABLE public.outings
  ADD COLUMN guests_can_edit BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN guests_can_choose_day BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN guests_can_invite BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.outings.guests_can_edit IS
  'The guests who come change the hours, keep a place for everybody and remove steps.';
COMMENT ON COLUMN public.outings.guests_can_choose_day IS
  'The guests who come choose the day, and the days to choose from.';
COMMENT ON COLUMN public.outings.guests_can_invite IS
  'The guests who come invite their own friends.';

ALTER TABLE public.outing_participants
  ADD COLUMN invited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.outing_participants.invited_by IS
  'Who sent the invitation; NULL (before this column) means the organizer.';
CREATE INDEX outing_participants_invited_by_idx ON public.outing_participants (invited_by);

-- Who may do what ------------------------------------------------------------------
CREATE FUNCTION public.can_edit_outing(p_outing_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.outings o
    WHERE o.id = p_outing_id AND (o.created_by = auth.uid()
      OR (o.guests_can_edit AND public.is_outing_attendee(o.id)))
  );
$$;

CREATE FUNCTION public.can_choose_outing_day(p_outing_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.outings o
    WHERE o.id = p_outing_id AND (o.created_by = auth.uid()
      OR (o.guests_can_choose_day AND public.is_outing_attendee(o.id)))
  );
$$;

CREATE FUNCTION public.can_invite_to_outing(p_outing_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.outings o
    WHERE o.id = p_outing_id AND (o.created_by = auth.uid()
      OR (o.guests_can_invite AND public.is_outing_attendee(o.id)))
  );
$$;

REVOKE EXECUTE ON FUNCTION public.can_edit_outing(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_choose_outing_day(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_invite_to_outing(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_edit_outing(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_choose_outing_day(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_invite_to_outing(UUID) TO authenticated;

-- The steps -------------------------------------------------------------------------
DROP POLICY "Créateur ou organisateur peut modifier un planned_outing" ON public.planned_outings;
CREATE POLICY "Auteur ou éditeur peut modifier un planned_outing" ON public.planned_outings
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = created_by OR public.can_edit_outing(outing_id))
  WITH CHECK ((SELECT auth.uid()) = created_by OR public.can_edit_outing(outing_id));

DROP POLICY "Créateur ou organisateur peut supprimer un planned_outing" ON public.planned_outings;
CREATE POLICY "Auteur ou éditeur peut supprimer un planned_outing" ON public.planned_outings
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = created_by OR public.can_edit_outing(outing_id));

CREATE OR REPLACE FUNCTION public.reschedule_outing_steps(p_outing_id uuid, p_steps jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
DECLARE
  v_step JSONB;
  v_earliest TIMESTAMPTZ;
  v_duration INTEGER;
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

-- A later first step postpones the meeting, which pushes the steps (outings_align_planned_outings).
CREATE FUNCTION public.postpone_outing(p_outing_id UUID, p_start_date TIMESTAMPTZ)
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

  UPDATE public.outings SET start_date = p_start_date WHERE id = p_outing_id;
END;
$$;
COMMENT ON FUNCTION public.postpone_outing(UUID, TIMESTAMPTZ) IS
  'Moves the start of an outing later in its day; the steps it reaches are pushed.';
REVOKE EXECUTE ON FUNCTION public.postpone_outing(UUID, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.postpone_outing(UUID, TIMESTAMPTZ) TO authenticated;

-- Its parameter changes name: it cannot be replaced in place.
DROP FUNCTION public.lock_outing_step(UUID, BOOLEAN);
CREATE FUNCTION public.lock_outing_step(p_step_id uuid, p_editors_only boolean)
 RETURNS planned_outings
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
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
  IF p_editors_only AND NOT public.can_edit_outing(v_step.outing_id) THEN
    RAISE EXCEPTION 'this step cannot be decided by the caller' USING ERRCODE = '42501';
  END IF;
  IF v_step.finished_at IS NOT NULL OR v_step.status = 'cancelled'
    OR (v_step.status = 'skipped' AND v_step.started_at IS NULL)
  THEN
    RAISE EXCEPTION 'this step is over' USING ERRCODE = '22023';
  END IF;
  RETURN v_step;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.lock_outing_step(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.propose_step_option(p_step_id uuid, p_title text, p_place_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
DECLARE
  v_step public.planned_outings%ROWTYPE;
  v_option_id UUID;
BEGIN
  v_step := public.lock_outing_step(p_step_id, false);

  -- A step that already has its place is reopened by those who can edit it.
  IF (v_step.choice_status IS NULL AND v_step.place_id IS NOT NULL
      OR v_step.choice_status = 'decided')
    AND v_step.created_by <> auth.uid()
    AND NOT public.can_edit_outing(v_step.outing_id)
  THEN
    RAISE EXCEPTION 'this step is already decided' USING ERRCODE = '42501';
  END IF;

  -- The place the step had becomes its first option.
  IF v_step.choice_status IS NULL AND v_step.place_id IS NOT NULL THEN
    INSERT INTO public.outing_step_options (step_id, outing_id, title, place_id, proposed_by)
    VALUES (v_step.id, v_step.outing_id, left(btrim(v_step.title), 120), v_step.place_id,
            v_step.created_by);
  END IF;

  -- The step is locked: nobody adds the same option between this read and the insert.
  SELECT id INTO v_option_id FROM public.outing_step_options
  WHERE step_id = v_step.id AND lower(btrim(title)) = lower(btrim(p_title))
    AND (p_place_id IS NULL OR place_id = p_place_id)
  ORDER BY place_id IS NOT NULL, created_at, id
  LIMIT 1;

  IF v_option_id IS NULL THEN
    INSERT INTO public.outing_step_options (step_id, outing_id, title, place_id, proposed_by)
    VALUES (v_step.id, v_step.outing_id, btrim(p_title), p_place_id, auth.uid())
    RETURNING id INTO v_option_id;
  END IF;

  PERFORM public.save_step_vote(v_step, v_option_id);

  -- A split group stays split: the new option is one more group.
  IF v_step.choice_status IS DISTINCT FROM 'split' THEN
    UPDATE public.planned_outings
    SET choice_status = 'open', decided_option_id = NULL, place_id = NULL,
      title = COALESCE(question_title, title), question_title = NULL
    WHERE id = v_step.id;
  END IF;

  RETURN v_option_id;
END;
$$;

-- The day -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_outing_days(p_outing_id uuid, p_days date[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_days DATE[] := ARRAY(SELECT DISTINCT d FROM unnest(coalesce(p_days, ARRAY[]::DATE[])) AS d);
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_choose_outing_day(p_outing_id) THEN
    RAISE EXCEPTION 'these days cannot be changed by the caller' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (SELECT 1 FROM public.outings o WHERE o.id = p_outing_id AND o.start_date IS NOT NULL)
     AND (
       EXISTS (SELECT 1 FROM unnest(v_days) AS d
               WHERE NOT EXISTS (SELECT 1 FROM public.outing_days od
                                 WHERE od.outing_id = p_outing_id AND od.day = d))
       OR EXISTS (SELECT 1 FROM public.outing_days od
                  WHERE od.outing_id = p_outing_id AND NOT (od.day = ANY (v_days)))
     ) THEN
    RAISE EXCEPTION 'the candidate days cannot change while a day is chosen' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(v_days) AS d
    WHERE d < CURRENT_DATE
      AND NOT EXISTS (
        SELECT 1 FROM public.outing_days od WHERE od.outing_id = p_outing_id AND od.day = d
      )
  ) THEN
    RAISE EXCEPTION 'a new candidate day cannot be in the past' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.outing_activities a
    JOIN public.planned_outings p ON p.activity_id = a.id
    WHERE a.outing_id = p_outing_id
      AND a.day IS NOT NULL
      AND NOT (a.day = ANY (v_days))
  ) THEN
    RAISE EXCEPTION 'a day with an activity placed in the planning cannot be removed'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.outing_activities
  SET day = NULL, chosen = false
  WHERE outing_id = p_outing_id AND day IS NOT NULL AND NOT (day = ANY (v_days));

  DELETE FROM public.outing_days
  WHERE outing_id = p_outing_id AND NOT (day = ANY (v_days));

  INSERT INTO public.outing_days (outing_id, day)
  SELECT p_outing_id, d FROM unnest(v_days) AS d
  ON CONFLICT (outing_id, day) DO NOTHING;
END;
$$;

CREATE FUNCTION public.set_outing_date(p_outing_id UUID, p_start_date TIMESTAMPTZ DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_choose_outing_day(p_outing_id) THEN
    RAISE EXCEPTION 'the day cannot be chosen by the caller' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_outing FROM public.outings WHERE id = p_outing_id FOR UPDATE;
  -- Only the organizer takes back an outing that began, or is over.
  IF v_outing.created_by <> auth.uid() AND v_outing.status NOT IN ('draft', 'planned') THEN
    RAISE EXCEPTION 'the outing has begun' USING ERRCODE = '22023';
  END IF;

  UPDATE public.outings
  SET start_date = p_start_date,
      status = CASE WHEN p_start_date IS NULL THEN 'draft' ELSE 'planned' END::public.outing_status
  WHERE id = p_outing_id;
END;
$$;
COMMENT ON FUNCTION public.set_outing_date(UUID, TIMESTAMPTZ) IS
  'Chooses the day of an outing (planned), or takes it back without one (draft again).';
REVOKE EXECUTE ON FUNCTION public.set_outing_date(UUID, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_outing_date(UUID, TIMESTAMPTZ) TO authenticated;

-- The invitations ------------------------------------------------------------------------
DROP POLICY "Organisateur peut inviter des participants" ON public.outing_participants;
CREATE POLICY "Organisateur peut inviter des participants" ON public.outing_participants
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_outing_organizer(outing_id, (SELECT auth.uid()))
    AND (status = 'invited' OR user_id = (SELECT auth.uid()))
    AND (invited_by IS NULL OR invited_by = (SELECT auth.uid()))
  );

CREATE OR REPLACE FUNCTION public.invite_to_outing(p_outing_id uuid, p_invitee_ids uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  v_user UUID := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_invite_to_outing(p_outing_id) THEN
    RAISE EXCEPTION 'the caller cannot invite to this outing' USING ERRCODE = '42501';
  END IF;

  RETURN public.invite_friends_to_outing(p_outing_id, v_user, p_invitee_ids);
END;
$$;

CREATE OR REPLACE FUNCTION public.invite_friends_to_outing(p_outing_id uuid, p_inviter_id uuid, p_invitee_ids uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  v_invitee UUID;
  v_count INTEGER := 0;
  v_rows INTEGER;
BEGIN
  FOREACH v_invitee IN ARRAY coalesce(p_invitee_ids, ARRAY[]::UUID[]) LOOP
    CONTINUE WHEN v_invitee = p_inviter_id;
    IF NOT EXISTS (
      SELECT 1 FROM public.friendships f
      WHERE f.status = 'accepted'
        AND (
          (f.user_id = p_inviter_id AND f.friend_id = v_invitee)
          OR (f.friend_id = p_inviter_id AND f.user_id = v_invitee)
        )
    ) THEN
      RAISE EXCEPTION 'invitee % is not an accepted friend', v_invitee USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.outing_participants (outing_id, user_id, status, invited_by)
    VALUES (p_outing_id, v_invitee, 'invited', p_inviter_id)
    ON CONFLICT (outing_id, user_id) DO UPDATE
      SET status = 'invited', responded_at = NULL, invited_by = p_inviter_id
      WHERE public.outing_participants.status = 'declined';
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    v_count := v_count + v_rows;
  END LOOP;

  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_outing_invitation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
DECLARE
  v_outing public.outings;
BEGIN
  IF NEW.status <> 'invited' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_outing FROM public.outings WHERE id = NEW.outing_id;
  IF NOT FOUND OR v_outing.created_by = NEW.user_id THEN
    RETURN NEW;
  END IF;

  PERFORM public.enqueue_notification(
    NEW.user_id,
    'outing_invite',
    'Invitation à une sortie',
    public.display_name_of(COALESCE(NEW.invited_by, v_outing.created_by)) || ' t''invite à « ' || v_outing.title || ' ».',
    jsonb_build_object('route', '/outing/' || NEW.outing_id::TEXT)
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.remind_outing_guest(p_outing_id uuid, p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
DECLARE
  v_outing public.outings;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.is_outing_attendee(p_outing_id) THEN
    RAISE EXCEPTION 'only an attendee can remind a guest' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_outing FROM public.outings WHERE id = p_outing_id;
  IF v_outing.status IN ('done', 'cancelled') THEN
    RAISE EXCEPTION 'the outing is over' USING ERRCODE = '22023';
  END IF;

  -- The check and the write are one statement: two taps at once send a single reminder.
  UPDATE public.outing_participants
  SET reminded_at = now()
  WHERE outing_id = p_outing_id
    AND user_id = p_user_id
    AND status = 'invited'
    AND (reminded_at IS NULL OR reminded_at <= now() - INTERVAL '24 hours');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this guest has answered, or was reminded less than a day ago'
      USING ERRCODE = '22023';
  END IF;

  PERFORM public.enqueue_notification(
    p_user_id,
    'outing_reminder',
    'On attend ta réponse',
    public.display_name_of(auth.uid()) || ' attend ta réponse pour « ' || v_outing.title || ' ».',
    jsonb_build_object('route', '/outing/' || p_outing_id::TEXT)
  );
END;
$$;
