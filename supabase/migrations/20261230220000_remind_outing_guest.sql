-- ============================================================
-- Reminder sent by the organizer to a guest who has not answered yet, at most once a day.
-- Tests : supabase/tests/database/outing_reminders.test.sql
-- ============================================================

-- Clients cannot update this column (UPDATE is only granted on `status` and `responded_at`).
ALTER TABLE public.outing_participants ADD COLUMN reminded_at TIMESTAMPTZ;

ALTER TABLE public.notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('friend_request', 'friend_accepted', 'outing_invite', 'outing_reminder'));

-- Same as before, a reminder follows the preference of the invitations.
CREATE OR REPLACE FUNCTION public.enqueue_notification(
  p_user_id UUID,
  p_type    TEXT,
  p_title   TEXT,
  p_body    TEXT,
  p_data    JSONB DEFAULT '{}'::JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prefs public.notification_preferences;
  v_allowed BOOLEAN;
BEGIN
  SELECT * INTO v_prefs FROM public.notification_preferences WHERE user_id = p_user_id;

  -- No row = nothing opted out yet: every category is enabled by default.
  v_allowed := CASE
    WHEN p_type IN ('friend_request', 'friend_accepted') THEN COALESCE(v_prefs.friends, true)
    WHEN p_type IN ('outing_invite', 'outing_reminder') THEN COALESCE(v_prefs.outing_invites, true)
    ELSE false
  END;

  IF NOT v_allowed THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (p_user_id, p_type, p_title, p_body, COALESCE(p_data, '{}'::JSONB));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enqueue_notification(UUID, TEXT, TEXT, TEXT, JSONB)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.remind_outing_guest(p_outing_id UUID, p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_outing public.outings;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_outing FROM public.outings
  WHERE id = p_outing_id AND created_by = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'only the organizer can remind a guest' USING ERRCODE = '42501';
  END IF;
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
    public.display_name_of(v_outing.created_by) || ' attend ta réponse pour « ' || v_outing.title || ' ».',
    jsonb_build_object('route', '/outing/' || p_outing_id::TEXT)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.remind_outing_guest(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remind_outing_guest(UUID, UUID) TO authenticated;
