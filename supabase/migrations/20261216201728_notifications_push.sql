-- ============================================================
-- Migration: notifications_push
-- Description: Push notifications.
--   1. push_tokens             : Expo push tokens of the user's devices
--                                (written only through register_push_token).
--   2. notification_preferences: per-category opt-out (friends, outing invites).
--   3. notifications           : outbox + history of what was sent to each user.
--   4. enqueue_notification    : internal helper; honours the preferences.
--   5. Triggers                : friend request received / accepted, outing invitation.
--   6. dispatch_push_notification: calls the `send-push` Edge Function through pg_net
--                                  when the Vault secrets are configured (no-op otherwise).
-- Tests : supabase/tests/database/notifications_push.test.sql
-- Setup : docs/NOTIFICATIONS.md
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- ============================================================
-- 1. PUSH TOKENS
-- ============================================================
CREATE TABLE public.push_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token       TEXT NOT NULL,
  platform    TEXT NOT NULL CHECK (platform IN ('ios', 'android')),
  device_name TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT push_tokens_token_unique UNIQUE (token),
  CONSTRAINT push_tokens_token_format
    CHECK (token ~ '^(Expo|Exponent)PushToken\[.+\]$')
);

CREATE INDEX push_tokens_user_idx ON public.push_tokens (user_id);

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

-- A device token is moved between accounts by register_push_token (SECURITY DEFINER):
-- clients can only read and delete their own rows.
REVOKE ALL ON public.push_tokens FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.push_tokens TO authenticated;
-- The send-push Edge Function runs as service_role: it prunes tokens Expo reports as dead.
GRANT SELECT, DELETE ON public.push_tokens TO service_role;

CREATE POLICY "Users can view their own push tokens"
  ON public.push_tokens FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete their own push tokens"
  ON public.push_tokens FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Registers (or re-assigns) the push token of the current device to the signed-in user.
-- A shared device that signs into another account takes the token over, so the previous
-- account stops receiving the notifications of this phone.
CREATE OR REPLACE FUNCTION public.register_push_token(
  p_token       TEXT,
  p_platform    TEXT,
  p_device_name TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  INSERT INTO public.push_tokens (user_id, token, platform, device_name)
  VALUES (v_user_id, p_token, p_platform, NULLIF(btrim(p_device_name), ''))
  ON CONFLICT (token) DO UPDATE
    SET user_id     = EXCLUDED.user_id,
        platform    = EXCLUDED.platform,
        device_name = EXCLUDED.device_name,
        updated_at  = now();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.register_push_token(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_token(TEXT, TEXT, TEXT) TO authenticated;

-- ============================================================
-- 2. NOTIFICATION PREFERENCES
-- ============================================================
CREATE TABLE public.notification_preferences (
  user_id        UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  friends        BOOLEAN NOT NULL DEFAULT true,
  outing_invites BOOLEAN NOT NULL DEFAULT true,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notification_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notification_preferences TO authenticated;

CREATE POLICY "Users can view their own notification preferences"
  ON public.notification_preferences FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can create their own notification preferences"
  ON public.notification_preferences FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update their own notification preferences"
  ON public.notification_preferences FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================
-- 3. NOTIFICATIONS (outbox + history)
-- ============================================================
CREATE TABLE public.notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type       TEXT NOT NULL CHECK (type IN ('friend_request', 'friend_accepted', 'outing_invite')),
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  -- Deep-link payload read by the app when the notification is tapped (e.g. {"route": "/outing/<id>"}).
  data       JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at    TIMESTAMPTZ
);

CREATE INDEX notifications_user_created_idx ON public.notifications (user_id, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Rows are created by triggers and updated by the Edge Function (service role).
REVOKE ALL ON public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
-- The send-push Edge Function (service_role) reads a notification and marks it sent.
GRANT SELECT, UPDATE ON public.notifications TO service_role;

CREATE POLICY "Users can view their own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ============================================================
-- 4. enqueue_notification (internal)
-- ============================================================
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
    WHEN p_type = 'outing_invite' THEN COALESCE(v_prefs.outing_invites, true)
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

-- ============================================================
-- 5. TRIGGERS
-- ============================================================
CREATE OR REPLACE FUNCTION public.display_name_of(p_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(NULLIF(btrim(full_name), ''), 'Un ami')
  FROM public.profiles
  WHERE id = p_user_id;
$$;

REVOKE EXECUTE ON FUNCTION public.display_name_of(UUID) FROM PUBLIC, anon, authenticated;

-- Friend request received (INSERT pending) and accepted (UPDATE -> accepted).
CREATE OR REPLACE FUNCTION public.notify_friendship_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    PERFORM public.enqueue_notification(
      NEW.friend_id,
      'friend_request',
      'Nouvelle demande d''ami',
      public.display_name_of(NEW.user_id) || ' veut devenir ton ami.',
      jsonb_build_object('route', '/(tabs)/profil')
    );
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted' THEN
    PERFORM public.enqueue_notification(
      NEW.user_id,
      'friend_accepted',
      'Demande acceptée',
      public.display_name_of(NEW.friend_id) || ' a accepté ta demande d''ami.',
      jsonb_build_object('route', '/(tabs)/profil')
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER friendships_notify
  AFTER INSERT OR UPDATE OF status ON public.friendships
  FOR EACH ROW EXECUTE FUNCTION public.notify_friendship_change();

-- Outing invitation (the organizer's own participant row is never 'invited').
CREATE OR REPLACE FUNCTION public.notify_outing_invitation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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
    public.display_name_of(v_outing.created_by) || ' t''invite à « ' || v_outing.title || ' ».',
    jsonb_build_object('route', '/outing/' || NEW.outing_id::TEXT)
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER outing_participants_notify
  AFTER INSERT ON public.outing_participants
  FOR EACH ROW EXECUTE FUNCTION public.notify_outing_invitation();

-- ============================================================
-- 6. DISPATCH to the Edge Function
-- ============================================================
-- Reads two Vault secrets (see docs/NOTIFICATIONS.md):
--   push_function_url    : https://<project-ref>.supabase.co/functions/v1/send-push
--   push_webhook_secret  : shared secret checked by the function (header x-webhook-secret)
-- Without them (local stack, tests) the notification stays in the table, unsent.
-- A delivery problem must never roll back the friendship / invitation that caused it.
CREATE OR REPLACE FUNCTION public.dispatch_push_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_url    TEXT;
  v_secret TEXT;
BEGIN
  SELECT decrypted_secret INTO v_url
    FROM vault.decrypted_secrets WHERE name = 'push_function_url' LIMIT 1;
  SELECT decrypted_secret INTO v_secret
    FROM vault.decrypted_secrets WHERE name = 'push_webhook_secret' LIMIT 1;

  IF v_url IS NULL OR v_secret IS NULL THEN
    RETURN NEW;
  END IF;

  PERFORM net.http_post(
    url     := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', v_secret
    ),
    body    := jsonb_build_object('notification_id', NEW.id)
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'dispatch_push_notification failed: %', SQLERRM;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.dispatch_push_notification() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER notifications_dispatch
  AFTER INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.dispatch_push_notification();

-- Trigger functions are never called directly by clients.
REVOKE EXECUTE ON FUNCTION public.notify_friendship_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_outing_invitation() FROM PUBLIC, anon, authenticated;
