-- ============================================================
-- pgTAP tests: push notifications (push_tokens, preferences, triggers)
-- Run: npm run db:test  (supabase test db, local stack required)
--
-- Seed accounts:
--   Alice   11111111-1111-1111-1111-111111111111
--   Bob     22222222-2222-2222-2222-222222222222
--   Charlie 33333333-3333-3333-3333-333333333333
-- The Vault secrets are not set in tests, so nothing is sent: rows just stay in `notifications`.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(26);

CREATE FUNCTION pg_temp.login(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  SELECT set_config('role', 'authenticated', true);
$$;

-- ============================================================
-- 1. Schema and privileges
-- ============================================================
SELECT has_table('public', 'push_tokens', 'push_tokens exists');
SELECT has_table('public', 'notification_preferences', 'notification_preferences exists');
SELECT has_table('public', 'notifications', 'notifications exists');
SELECT ok(
  (SELECT bool_and(relrowsecurity) FROM pg_class
   WHERE oid IN ('public.push_tokens'::regclass,
                 'public.notification_preferences'::regclass,
                 'public.notifications'::regclass)),
  'RLS is enabled on the three notification tables'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.push_tokens', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.push_tokens', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.notifications', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.notifications', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.notifications', 'SELECT'),
  'clients cannot write push_tokens or notifications; anonymous visitors cannot read them'
);

SELECT ok(
  has_table_privilege('service_role', 'public.notifications', 'SELECT')
  AND has_table_privilege('service_role', 'public.notifications', 'UPDATE')
  AND has_table_privilege('service_role', 'public.push_tokens', 'SELECT')
  AND has_table_privilege('service_role', 'public.push_tokens', 'DELETE'),
  'the send-push Edge Function (service_role) can read notifications, mark them sent and prune dead tokens'
);

-- Clean slate for the notifications created by the seeds.
DELETE FROM public.notifications;
DELETE FROM public.friendships
WHERE (user_id = '22222222-2222-2222-2222-222222222222'
       AND friend_id = '33333333-3333-3333-3333-333333333333')
   OR (user_id = '33333333-3333-3333-3333-333333333333'
       AND friend_id = '22222222-2222-2222-2222-222222222222');
DELETE FROM public.notifications;

-- ============================================================
-- 2. Friend request / acceptance
-- ============================================================
INSERT INTO public.friendships (user_id, friend_id, status)
VALUES ('22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', 'pending');

SELECT results_eq(
  $$ SELECT type, title FROM public.notifications
     WHERE user_id = '33333333-3333-3333-3333-333333333333' $$,
  $$ VALUES ('friend_request'::TEXT, 'Nouvelle demande d''ami'::TEXT) $$,
  'a friend request notifies the person who receives it'
);
SELECT ok(
  (SELECT body LIKE public.display_name_of('22222222-2222-2222-2222-222222222222') || '%'
   FROM public.notifications WHERE user_id = '33333333-3333-3333-3333-333333333333'),
  'the friend request names the sender'
);
SELECT is(
  (SELECT count(*)::INT FROM public.notifications
   WHERE user_id = '22222222-2222-2222-2222-222222222222'),
  0,
  'the sender of a friend request is not notified'
);

UPDATE public.friendships SET status = 'accepted'
WHERE user_id = '22222222-2222-2222-2222-222222222222'
  AND friend_id = '33333333-3333-3333-3333-333333333333';

SELECT results_eq(
  $$ SELECT type FROM public.notifications
     WHERE user_id = '22222222-2222-2222-2222-222222222222' $$,
  $$ VALUES ('friend_accepted'::TEXT) $$,
  'accepting a request notifies the sender'
);

UPDATE public.friendships SET updated_at = now()
WHERE user_id = '22222222-2222-2222-2222-222222222222'
  AND friend_id = '33333333-3333-3333-3333-333333333333';
SELECT is(
  (SELECT count(*)::INT FROM public.notifications
   WHERE user_id = '22222222-2222-2222-2222-222222222222'),
  1,
  'touching an already accepted friendship does not notify again'
);

-- Preferences: Charlie opts out of friend notifications
INSERT INTO public.notification_preferences (user_id, friends)
VALUES ('33333333-3333-3333-3333-333333333333', false);
DELETE FROM public.friendships
WHERE user_id = '22222222-2222-2222-2222-222222222222'
  AND friend_id = '33333333-3333-3333-3333-333333333333';
DELETE FROM public.notifications;
INSERT INTO public.friendships (user_id, friend_id, status)
VALUES ('22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', 'pending');
SELECT is(
  (SELECT count(*)::INT FROM public.notifications
   WHERE user_id = '33333333-3333-3333-3333-333333333333'),
  0,
  'a user who disabled friend notifications gets none'
);

-- ============================================================
-- 3. Outing invitation
-- ============================================================
INSERT INTO public.outings (id, title, status, created_by)
VALUES ('d9999999-9999-9999-9999-999999999999', 'Test sortie notif', 'draft',
        '11111111-1111-1111-1111-111111111111');
INSERT INTO public.outing_participants (outing_id, user_id, status) VALUES
  ('d9999999-9999-9999-9999-999999999999', '11111111-1111-1111-1111-111111111111', 'accepted'),
  ('d9999999-9999-9999-9999-999999999999', '22222222-2222-2222-2222-222222222222', 'invited');

SELECT results_eq(
  $$ SELECT type, data->>'route' FROM public.notifications
     WHERE user_id = '22222222-2222-2222-2222-222222222222' $$,
  $$ VALUES ('outing_invite'::TEXT, '/outing/d9999999-9999-9999-9999-999999999999'::TEXT) $$,
  'an invitation notifies the invitee with a link to the outing'
);
SELECT ok(
  (SELECT body LIKE '%Test sortie notif%' FROM public.notifications
   WHERE user_id = '22222222-2222-2222-2222-222222222222'),
  'the invitation names the outing'
);
SELECT is(
  (SELECT count(*)::INT FROM public.notifications
   WHERE user_id = '11111111-1111-1111-1111-111111111111'),
  0,
  'the organizer is not notified of their own participation'
);

INSERT INTO public.notification_preferences (user_id, outing_invites)
VALUES ('33333333-3333-3333-3333-333333333333', false)
ON CONFLICT (user_id) DO UPDATE SET outing_invites = false;
INSERT INTO public.outing_participants (outing_id, user_id, status)
VALUES ('d9999999-9999-9999-9999-999999999999', '33333333-3333-3333-3333-333333333333', 'invited');
SELECT is(
  (SELECT count(*)::INT FROM public.notifications
   WHERE user_id = '33333333-3333-3333-3333-333333333333' AND type = 'outing_invite'),
  0,
  'a user who disabled outing invitations gets none'
);

-- ============================================================
-- 4. Push tokens
-- ============================================================
SET LOCAL ROLE authenticated;
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');

SELECT lives_ok(
  $$ SELECT public.register_push_token('ExponentPushToken[abcdef123456]', 'ios', 'iPhone de Bob') $$,
  'register_push_token: a signed-in user registers a device'
);
SELECT results_eq(
  $$ SELECT user_id, platform FROM public.push_tokens
     WHERE token = 'ExponentPushToken[abcdef123456]' $$,
  $$ VALUES ('22222222-2222-2222-2222-222222222222'::UUID, 'ios'::TEXT) $$,
  'push_tokens: the token belongs to the caller'
);
SELECT throws_ok(
  $$ SELECT public.register_push_token('not-a-token', 'ios', NULL) $$,
  '23514', NULL,
  'register_push_token: a malformed token is refused'
);
SELECT throws_ok(
  $$ SELECT public.register_push_token('ExponentPushToken[zzz]', 'windows', NULL) $$,
  '23514', NULL,
  'register_push_token: an unknown platform is refused'
);

-- Same device, another account: the token moves
SELECT pg_temp.login('33333333-3333-3333-3333-333333333333');
SELECT lives_ok(
  $$ SELECT public.register_push_token('ExponentPushToken[abcdef123456]', 'ios', 'iPhone partagé') $$,
  'register_push_token: a device can be taken over by the next account'
);
SELECT is(
  (SELECT count(*)::INT FROM public.push_tokens
   WHERE token = 'ExponentPushToken[abcdef123456]' AND user_id = '33333333-3333-3333-3333-333333333333'),
  1,
  'push_tokens: the token now belongs to the new account'
);
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT is(
  (SELECT count(*)::INT FROM public.push_tokens),
  0,
  'push_tokens: the previous account no longer sees (or receives on) that device'
);

-- ============================================================
-- 5. Visibility of notifications and guards
-- ============================================================
SELECT is(
  (SELECT count(*)::INT FROM public.notifications
   WHERE user_id <> '22222222-2222-2222-2222-222222222222'),
  0,
  'notifications: a user only sees their own'
);
SELECT throws_ok(
  $$ INSERT INTO public.notifications (user_id, type, title, body)
     VALUES ('22222222-2222-2222-2222-222222222222', 'outing_invite', 'x', 'y') $$,
  '42501', NULL,
  'notifications: clients cannot create notifications'
);

SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);
SELECT throws_ok(
  $$ SELECT public.register_push_token('ExponentPushToken[anon]', 'ios', NULL) $$,
  '28000', 'Authentication required',
  'register_push_token: refused without a user'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
