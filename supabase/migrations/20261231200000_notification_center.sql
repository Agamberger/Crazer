-- ============================================================
-- Notification centre: the history of the notifications, read in the app.
--   - what is unread, who did it, which outing it is about;
--   - new events about an outing: somebody answered, the day was chosen, the programme changed,
--     the outing was deleted. They go to the people who come (or maybe), never to their author.
-- Hours are sent as data (`at`): only the app knows the time zone of its user.
-- ============================================================

ALTER TABLE public.notifications
  ADD COLUMN read_at TIMESTAMPTZ,
  ADD COLUMN actor_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  ADD COLUMN outing_id UUID REFERENCES public.outings(id) ON DELETE CASCADE,
  ADD COLUMN subject TEXT;
COMMENT ON COLUMN public.notifications.read_at IS 'When its user saw it in the app; NULL = unread.';
COMMENT ON COLUMN public.notifications.actor_id IS 'Who did it.';
COMMENT ON COLUMN public.notifications.subject IS
  'What changed in the outing: the same change repeated by the same person is not sent again.';
CREATE INDEX notifications_actor_idx ON public.notifications (actor_id);
CREATE INDEX notifications_outing_idx ON public.notifications (outing_id);

-- Nobody opens the app on months of unread history.
UPDATE public.notifications SET read_at = now();
-- Until now, only the organizer invited and sent reminders.
UPDATE public.notifications n SET outing_id = o.id, actor_id = o.created_by
FROM public.outings o
WHERE n.data ->> 'route' = '/outing/' || o.id::TEXT;

ALTER TABLE public.notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
  'friend_request', 'friend_accepted', 'outing_invite', 'outing_reminder',
  'outing_answer', 'outing_date', 'outing_change', 'outing_deleted'
));

ALTER TABLE public.notification_preferences
  ADD COLUMN outing_updates BOOLEAN NOT NULL DEFAULT true;

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- Reading -------------------------------------------------------------------------------
CREATE FUNCTION public.mark_notifications_read(p_until TIMESTAMPTZ)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.notifications SET read_at = now()
  WHERE user_id = auth.uid() AND read_at IS NULL AND created_at <= p_until;
END;
$$;
COMMENT ON FUNCTION public.mark_notifications_read(TIMESTAMPTZ) IS
  'Marks the caller''s notifications as read, up to the last one they were shown.';
REVOKE EXECUTE ON FUNCTION public.mark_notifications_read(TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_notifications_read(TIMESTAMPTZ) TO authenticated;

-- Sending -------------------------------------------------------------------------------
DROP FUNCTION public.enqueue_notification(UUID, TEXT, TEXT, TEXT, JSONB);
CREATE FUNCTION public.enqueue_notification(
  p_user_id       UUID,
  p_type          TEXT,
  p_title         TEXT,
  p_body          TEXT,
  p_data          JSONB,
  p_actor_id      UUID,
  p_outing_id     UUID DEFAULT NULL,
  p_subject       TEXT DEFAULT NULL,
  p_repeated_body TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prefs public.notification_preferences;
  v_allowed BOOLEAN;
  v_recent public.notifications;
BEGIN
  SELECT * INTO v_prefs FROM public.notification_preferences WHERE user_id = p_user_id;

  -- No row = nothing opted out yet: every category is enabled by default.
  v_allowed := CASE
    WHEN p_type IN ('friend_request', 'friend_accepted') THEN COALESCE(v_prefs.friends, true)
    WHEN p_type IN ('outing_invite', 'outing_reminder') THEN COALESCE(v_prefs.outing_invites, true)
    WHEN p_type IN ('outing_answer', 'outing_date', 'outing_change', 'outing_deleted')
      THEN COALESCE(v_prefs.outing_updates, true)
    ELSE false
  END;
  IF NOT v_allowed THEN
    RETURN;
  END IF;

  -- Only the last answer of a person, and the last day of an outing, are still true.
  IF p_type IN ('outing_answer', 'outing_date') THEN
    DELETE FROM public.notifications
    WHERE user_id = p_user_id AND outing_id = p_outing_id AND type = p_type
      AND (p_type = 'outing_date' OR actor_id = p_actor_id);
  END IF;

  -- Somebody arranging the programme sends one notification, not one per tap.
  IF p_subject IS NOT NULL THEN
    SELECT * INTO v_recent FROM public.notifications
    WHERE user_id = p_user_id AND outing_id = p_outing_id AND type = p_type
      AND actor_id = p_actor_id AND subject = p_subject
      AND created_at > now() - INTERVAL '1 hour'
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;
    IF FOUND THEN
      UPDATE public.notifications
      SET title = p_title, created_at = now(), read_at = NULL,
          body = CASE WHEN v_recent.body = p_body THEN p_body ELSE COALESCE(p_repeated_body, p_body) END,
          data = CASE WHEN v_recent.body = p_body OR p_repeated_body IS NULL
            THEN p_data ELSE p_data - 'at' END
      WHERE id = v_recent.id;
      RETURN;
    END IF;
  END IF;

  INSERT INTO public.notifications
    (user_id, type, title, body, data, actor_id, outing_id, subject)
  VALUES
    (p_user_id, p_type, p_title, p_body, COALESCE(p_data, '{}'::JSONB), p_actor_id, p_outing_id,
     p_subject);
END;
$$;
REVOKE EXECUTE ON FUNCTION
  public.enqueue_notification(UUID, TEXT, TEXT, TEXT, JSONB, UUID, UUID, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;

-- `p_text` follows the name of the person who does it: « Bob » + « a gardé … ».
CREATE FUNCTION public.notify_outing_attendees(
  p_outing        public.outings,
  p_type          TEXT,
  p_title         TEXT,
  p_text          TEXT,
  p_subject       TEXT DEFAULT NULL,
  p_repeated_text TEXT DEFAULT NULL,
  p_at            TIMESTAMPTZ DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_name TEXT := public.display_name_of(v_actor);
  v_is_deleted BOOLEAN := p_type = 'outing_deleted';
  v_attendee UUID;
BEGIN
  -- Done by the server, or by an account being deleted: there is nobody to name.
  IF v_name IS NULL OR p_outing.id IS NULL OR p_outing.status IN ('done', 'cancelled') THEN
    RETURN;
  END IF;

  FOR v_attendee IN
    SELECT p_outing.created_by
    UNION
    SELECT user_id FROM public.outing_participants
    WHERE outing_id = p_outing.id AND status IN ('accepted', 'maybe')
  LOOP
    CONTINUE WHEN v_attendee = v_actor;
    PERFORM public.enqueue_notification(
      v_attendee,
      p_type,
      p_title,
      v_name || ' ' || p_text,
      jsonb_strip_nulls(jsonb_build_object(
        'route', CASE WHEN v_is_deleted THEN '/(tabs)/sorties'
          ELSE '/outing/' || p_outing.id::TEXT END,
        'at', p_at
      )),
      v_actor,
      CASE WHEN v_is_deleted THEN NULL ELSE p_outing.id END,
      p_subject,
      v_name || ' ' || p_repeated_text
    );
  END LOOP;
END;
$$;
REVOKE EXECUTE ON FUNCTION
  public.notify_outing_attendees(public.outings, TEXT, TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;

-- A push goes through Expo, Apple and Google: « Chez … » and its address stay in the app.
CREATE FUNCTION public.notified_step_name(p_step public.planned_outings)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.places p WHERE p.id = p_step.place_id AND NOT p.is_public)
      THEN COALESCE(p_step.question_title, 'Adresse privée')
    ELSE p_step.title
  END;
$$;
REVOKE EXECUTE ON FUNCTION public.notified_step_name(public.planned_outings)
  FROM PUBLIC, anon, authenticated;

-- The existing events now name their author ------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_friendship_change()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    PERFORM public.enqueue_notification(
      NEW.friend_id,
      'friend_request',
      'Nouvelle demande d''ami',
      public.display_name_of(NEW.user_id) || ' veut devenir ton ami.',
      jsonb_build_object('route', '/(tabs)/profil'),
      NEW.user_id
    );
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted' THEN
    PERFORM public.enqueue_notification(
      NEW.user_id,
      'friend_accepted',
      'Demande acceptée',
      public.display_name_of(NEW.friend_id) || ' a accepté ta demande d''ami.',
      jsonb_build_object('route', '/(tabs)/profil'),
      NEW.friend_id
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_outing_invitation()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings;
  v_inviter UUID;
BEGIN
  IF NEW.status <> 'invited' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_outing FROM public.outings WHERE id = NEW.outing_id;
  IF NOT FOUND OR v_outing.created_by = NEW.user_id THEN
    RETURN NEW;
  END IF;

  v_inviter := COALESCE(NEW.invited_by, v_outing.created_by);
  PERFORM public.enqueue_notification(
    NEW.user_id,
    'outing_invite',
    'Invitation à une sortie',
    public.display_name_of(v_inviter) || ' t''invite à « ' || v_outing.title || ' ».',
    jsonb_build_object('route', '/outing/' || NEW.outing_id::TEXT),
    v_inviter,
    NEW.outing_id
  );
  RETURN NEW;
END;
$$;
-- Somebody who declined can be invited again: their row already exists.
CREATE TRIGGER outing_participants_notify_again
  AFTER UPDATE OF status ON public.outing_participants
  FOR EACH ROW
  WHEN (NEW.status = 'invited' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.notify_outing_invitation();

CREATE OR REPLACE FUNCTION public.remind_outing_guest(p_outing_id UUID, p_user_id UUID)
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
    jsonb_build_object('route', '/outing/' || p_outing_id::TEXT),
    auth.uid(),
    p_outing_id
  );
END;
$$;

-- Somebody answers ------------------------------------------------------------------------
CREATE FUNCTION public.notify_outing_answer()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings;
  v_name TEXT := public.display_name_of(NEW.user_id);
  v_reader UUID;
BEGIN
  SELECT * INTO v_outing FROM public.outings WHERE id = NEW.outing_id;
  IF NOT FOUND OR v_outing.status IN ('done', 'cancelled') OR v_name IS NULL
    OR auth.uid() IS DISTINCT FROM NEW.user_id
  THEN
    RETURN NEW;
  END IF;

  FOR v_reader IN SELECT v_outing.created_by UNION SELECT NEW.invited_by LOOP
    CONTINUE WHEN v_reader IS NULL OR v_reader = NEW.user_id;
    PERFORM public.enqueue_notification(
      v_reader,
      'outing_answer',
      CASE NEW.status WHEN 'accepted' THEN 'Un de plus !' WHEN 'maybe' THEN 'Peut-être'
        ELSE 'Un de moins' END,
      v_name || CASE NEW.status WHEN 'accepted' THEN ' vient à « '
        WHEN 'maybe' THEN ' viendra peut-être à « ' ELSE ' ne vient pas à « ' END
        || v_outing.title || ' ».',
      jsonb_build_object('route', '/outing/' || v_outing.id::TEXT, 'answer', NEW.status),
      NEW.user_id,
      v_outing.id
    );
  END LOOP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER outing_participants_notify_answer
  AFTER UPDATE OF status ON public.outing_participants
  FOR EACH ROW
  WHEN (NEW.status <> 'invited' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.notify_outing_answer();

-- The day ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_outing_date(
  p_outing_id UUID, p_start_date TIMESTAMPTZ DEFAULT NULL
)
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

  IF p_start_date IS NOT DISTINCT FROM v_outing.start_date THEN
    RETURN;
  END IF;
  PERFORM public.notify_outing_attendees(
    v_outing,
    'outing_date',
    CASE WHEN p_start_date IS NULL THEN 'Le jour est à revoir'
      WHEN v_outing.start_date IS NULL THEN 'C''est calé !' ELSE 'Nouvelle date' END,
    CASE WHEN p_start_date IS NULL THEN 'a retiré le jour de « '
      WHEN v_outing.start_date IS NULL THEN 'a choisi le jour de « '
      ELSE 'a changé la date de « ' END || v_outing.title || ' ».',
    p_at => p_start_date
  );
END;
$$;

-- The programme ---------------------------------------------------------------------------
CREATE FUNCTION public.notify_outing_hours(
  p_outing_id UUID, p_text TEXT, p_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings;
BEGIN
  SELECT * INTO v_outing FROM public.outings WHERE id = p_outing_id;
  PERFORM public.notify_outing_attendees(
    v_outing,
    'outing_change',
    'Changement d''heure',
    p_text || ' « ' || v_outing.title || ' ».',
    'hours',
    'a changé des heures dans « ' || v_outing.title || ' ».',
    p_at
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_outing_hours(UUID, TEXT, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.reschedule_outing_steps(p_outing_id UUID, p_steps JSONB)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step JSONB;
  v_earliest TIMESTAMPTZ;
  v_duration INTEGER;
  v_moved public.planned_outings[];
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
    SELECT p FROM jsonb_array_elements(p_steps) AS s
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

  IF cardinality(v_moved) = 1 THEN
    PERFORM public.notify_outing_hours(
      p_outing_id,
      'a changé l''heure de « ' || public.notified_step_name(v_moved[1]) || ' » dans',
      v_earliest
    );
  ELSIF cardinality(v_moved) > 1 THEN
    PERFORM public.notify_outing_hours(p_outing_id, 'a changé des heures dans');
  END IF;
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

  UPDATE public.outings SET start_date = p_start_date WHERE id = p_outing_id;
  PERFORM public.notify_outing_hours(p_outing_id, 'a décalé le rendez-vous de', p_start_date);
END;
$$;

CREATE FUNCTION public.notify_step_change()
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
    RETURN NULL;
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
  RETURN NULL;
END;
$$;
CREATE TRIGGER planned_outings_notify
  AFTER INSERT OR DELETE ON public.planned_outings
  FOR EACH ROW EXECUTE FUNCTION public.notify_step_change();
CREATE TRIGGER planned_outings_notify_choice
  AFTER UPDATE OF choice_status, decided_option_id ON public.planned_outings
  FOR EACH ROW
  WHEN (NEW.choice_status IS DISTINCT FROM OLD.choice_status
    OR NEW.decided_option_id IS DISTINCT FROM OLD.decided_option_id)
  EXECUTE FUNCTION public.notify_step_change();

-- The outing is deleted -------------------------------------------------------------------
CREATE FUNCTION public.notify_outing_deleted()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.notify_outing_attendees(OLD, 'outing_deleted', 'Sortie annulée',
    'a annulé « ' || OLD.title || ' ».');
  RETURN OLD;
END;
$$;
-- Before: its participants are gone right after.
CREATE TRIGGER outings_notify_deleted
  BEFORE DELETE ON public.outings
  FOR EACH ROW EXECUTE FUNCTION public.notify_outing_deleted();

REVOKE EXECUTE ON FUNCTION public.notify_outing_answer() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_step_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_outing_deleted() FROM PUBLIC, anon, authenticated;
