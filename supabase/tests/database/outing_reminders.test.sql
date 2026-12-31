-- ============================================================
-- pgTAP tests: reminder of a guest who has not answered (remind_outing_guest)
-- Alice organizes, Bob has not answered, Charlie comes.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(14);

CREATE FUNCTION pg_temp.login(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  SELECT set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.remind(p_user UUID) RETURNS TEXT LANGUAGE sql AS $$
  SELECT format('SELECT public.remind_outing_guest(%L, %L)',
    'aaaaaaaa-0000-4000-8000-00000000dddd', p_user);
$$;

INSERT INTO public.outings (id, title, created_by, status)
VALUES ('aaaaaaaa-0000-4000-8000-00000000dddd', 'Bowling',
        '11111111-1111-1111-1111-111111111111', 'draft');
INSERT INTO public.outing_participants (outing_id, user_id, status) VALUES
  ('aaaaaaaa-0000-4000-8000-00000000dddd', '11111111-1111-1111-1111-111111111111', 'accepted'),
  ('aaaaaaaa-0000-4000-8000-00000000dddd', '22222222-2222-2222-2222-222222222222', 'invited'),
  ('aaaaaaaa-0000-4000-8000-00000000dddd', '33333333-3333-3333-3333-333333333333', 'accepted')
ON CONFLICT (outing_id, user_id) DO UPDATE SET status = EXCLUDED.status;
DELETE FROM public.notifications;
DELETE FROM public.notification_preferences;

SELECT ok(
  NOT has_function_privilege('anon', 'public.remind_outing_guest(uuid, uuid)', 'EXECUTE'),
  'anonymous visitors cannot send reminders'
);
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.outing_participants', 'reminded_at', 'UPDATE'),
  'clients cannot reset the date of a reminder'
);
SELECT ok(
  NOT has_function_privilege('authenticated',
    'public.enqueue_notification(uuid, text, text, text, jsonb, uuid, uuid, text, text)', 'EXECUTE'),
  'clients still cannot create any notification'
);

SELECT pg_temp.login('99999999-9999-4999-8999-999999999999');
SELECT throws_ok(pg_temp.remind('22222222-2222-2222-2222-222222222222'), '42501', NULL,
  'somebody who does not come cannot remind a guest');

SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT throws_ok(pg_temp.remind('33333333-3333-3333-3333-333333333333'), '22023', NULL,
  'somebody who answered is not reminded');
SELECT throws_ok(pg_temp.remind('99999999-9999-4999-8999-999999999999'), '22023', NULL,
  'somebody who is not invited is not reminded');
SELECT lives_ok(pg_temp.remind('22222222-2222-2222-2222-222222222222'),
  'the organizer reminds a guest who has not answered');
SELECT throws_ok(pg_temp.remind('22222222-2222-2222-2222-222222222222'), '22023', NULL,
  'not twice the same day');
RESET role;

SELECT results_eq(
  $$ SELECT user_id, type, data ->> 'route' FROM public.notifications $$,
  $$ VALUES ('22222222-2222-2222-2222-222222222222'::UUID, 'outing_reminder'::TEXT,
             '/outing/aaaaaaaa-0000-4000-8000-00000000dddd'::TEXT) $$,
  'one notification, which opens the outing'
);

UPDATE public.outing_participants SET reminded_at = now() - INTERVAL '25 hours'
WHERE user_id = '22222222-2222-2222-2222-222222222222'
  AND outing_id = 'aaaaaaaa-0000-4000-8000-00000000dddd';
INSERT INTO public.notification_preferences (user_id, friends, outing_invites)
VALUES ('22222222-2222-2222-2222-222222222222', true, false);
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT lives_ok(pg_temp.remind('22222222-2222-2222-2222-222222222222'), 'again the next day');
RESET role;
SELECT is((SELECT count(*) FROM public.notifications), 1::BIGINT,
  'nothing is sent to somebody who turned the invitations off');

UPDATE public.outing_participants SET reminded_at = NULL
WHERE outing_id = 'aaaaaaaa-0000-4000-8000-00000000dddd';
UPDATE public.outings SET status = 'done' WHERE id = 'aaaaaaaa-0000-4000-8000-00000000dddd';
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT throws_ok(pg_temp.remind('22222222-2222-2222-2222-222222222222'), '22023', NULL,
  'no reminder once the outing is over');
RESET role;
UPDATE public.outings SET status = 'cancelled' WHERE id = 'aaaaaaaa-0000-4000-8000-00000000dddd';
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT throws_ok(pg_temp.remind('22222222-2222-2222-2222-222222222222'), '22023', NULL,
  'no reminder for a cancelled outing');
RESET role;
SELECT is(
  (SELECT reminded_at FROM public.outing_participants
   WHERE outing_id = 'aaaaaaaa-0000-4000-8000-00000000dddd'
     AND user_id = '22222222-2222-2222-2222-222222222222'),
  NULL, 'a refused reminder leaves no date');

SELECT * FROM finish();
ROLLBACK;
