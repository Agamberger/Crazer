-- ============================================================
-- What the last review of the outings found.
--   - an outing, or a step, that is on again is pushed, even right after it was called off;
--   - an outing in progress is postponed past midnight by whoever changes the hours;
--   - the name of a private address stays out of the notifications once its owner deleted it.
-- ============================================================

-- On and off --------------------------------------------------------------------------------
-- A push only leaves with a new row: the opposite news never hides in the previous one.
CREATE OR REPLACE FUNCTION public.enqueue_notification(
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

  -- Only the last answer of a person, the last day of an outing, and whether it or a step is on,
  -- are still true.
  IF p_type IN ('outing_answer', 'outing_date') THEN
    DELETE FROM public.notifications
    WHERE user_id = p_user_id AND outing_id = p_outing_id AND type = p_type
      AND (p_type = 'outing_date' OR actor_id = p_actor_id);
  ELSIF p_subject = 'status' OR p_subject LIKE 'status:%' THEN
    DELETE FROM public.notifications
    WHERE user_id = p_user_id AND outing_id = p_outing_id AND type = p_type
      AND subject = p_subject;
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

CREATE OR REPLACE FUNCTION public.notify_step_edited()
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
      'status:' || NEW.id
    );
  ELSIF NOT v_is_off AND NEW.started_at IS NULL AND NEW.scheduled_for <> OLD.scheduled_for THEN
    PERFORM public.notify_moved_steps(NEW.outing_id, ARRAY[NEW.id]);
  END IF;
  RETURN NULL;
END;
$$;

-- An outing in progress ----------------------------------------------------------------------
-- It is not held to the day it was planned, as in `lower_outing_start_date`.
CREATE OR REPLACE FUNCTION public.postpone_outing(p_outing_id UUID, p_start_date TIMESTAMPTZ)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_start_date TIMESTAMPTZ;
  v_status public.outing_status;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_edit_outing(p_outing_id) THEN
    RAISE EXCEPTION 'this programme cannot be changed by the caller' USING ERRCODE = '42501';
  END IF;

  SELECT start_date, status INTO v_start_date, v_status
  FROM public.outings WHERE id = p_outing_id FOR UPDATE;
  -- Further away, it is another day: set_outing_date, for those who choose the day.
  IF v_start_date IS NULL OR p_start_date IS NULL
    OR p_start_date <= v_start_date OR p_start_date > v_start_date + INTERVAL '23 hours'
  THEN
    RAISE EXCEPTION 'an outing is only postponed within its day' USING ERRCODE = '22023';
  END IF;
  IF v_status <> 'ongoing'
    AND public.outing_day(p_start_date) <> public.outing_day(v_start_date)
    AND NOT public.can_choose_outing_day(p_outing_id)
  THEN
    RAISE EXCEPTION 'the day cannot be chosen by the caller' USING ERRCODE = '42501';
  END IF;

  UPDATE public.outings SET start_date = p_start_date WHERE id = p_outing_id;
  PERFORM public.notify_outing_hours(p_outing_id, 'a décalé le rendez-vous de', p_start_date);
END;
$$;

-- The names of the deleted private addresses ---------------------------------------------------
CREATE FUNCTION public.private_name_hash(p_name TEXT)
RETURNS TEXT
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$
  SELECT md5(lower(left(btrim(p_name), 120)));
$$;
COMMENT ON FUNCTION public.private_name_hash(TEXT) IS
  'Compares the names given to a private address, cut as the title of an option.';
REVOKE EXECUTE ON FUNCTION public.private_name_hash(TEXT) FROM PUBLIC, anon, authenticated;

-- Without its place, a step keeps a name that nothing tells apart from the others.
CREATE TABLE public.deleted_private_names (
  outing_id UUID NOT NULL REFERENCES public.outings(id) ON DELETE CASCADE,
  name_hash TEXT NOT NULL,
  PRIMARY KEY (outing_id, name_hash)
);
COMMENT ON TABLE public.deleted_private_names IS
  'Names left on an outing by deleted private addresses, never sent in a notification.';
ALTER TABLE public.deleted_private_names ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.deleted_private_names FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.remember_private_names()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- The outings of an account being deleted may be gone already.
  INSERT INTO public.deleted_private_names (outing_id, name_hash)
  SELECT o.id, public.private_name_hash(names.name)
  FROM (
    SELECT outing_id, title FROM public.outing_activities WHERE place_id = OLD.id
    UNION ALL
    SELECT outing_id, title FROM public.outing_step_options WHERE place_id = OLD.id
    UNION ALL
    SELECT outing_id, title FROM public.planned_outings WHERE place_id = OLD.id
  ) AS used
  JOIN public.outings o ON o.id = used.outing_id
  CROSS JOIN LATERAL (VALUES (used.title), (OLD.name)) AS names(name)
  WHERE names.name IS NOT NULL
  ON CONFLICT DO NOTHING;
  RETURN OLD;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.remember_private_names() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER places_remember_private_names
  BEFORE DELETE ON public.places
  FOR EACH ROW WHEN (NOT OLD.is_public)
  EXECUTE FUNCTION public.remember_private_names();

-- The title of the step, else its question, unless it is the name of a private address: the one of
-- its place, of an option put to the vote, or of an address deleted since.
CREATE OR REPLACE FUNCTION public.notified_step_name(p_step public.planned_outings)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT candidate.name
     FROM (VALUES
       (1, CASE WHEN NOT EXISTS (
         SELECT 1 FROM public.places p WHERE p.id = p_step.place_id AND NOT p.is_public
       ) THEN p_step.title END),
       (2, p_step.question_title)
     ) AS candidate(rank, name)
     WHERE candidate.name IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM public.outing_step_options o
         JOIN public.places p ON p.id = o.place_id
         WHERE o.step_id = p_step.id AND NOT p.is_public
           AND public.private_name_hash(o.title) = public.private_name_hash(candidate.name)
       )
       AND NOT EXISTS (
         SELECT 1 FROM public.deleted_private_names d
         WHERE d.outing_id = p_step.outing_id
           AND d.name_hash = public.private_name_hash(candidate.name)
       )
     ORDER BY candidate.rank
     LIMIT 1),
    'Adresse privée');
$$;
