-- ============================================================
-- pgTAP tests: what the guests of an outing may change (outing_rights)
-- Alice organizes, Bob comes, Charlie has not answered. Dave is a friend of Bob only.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(57);

CREATE FUNCTION pg_temp.login(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  SELECT set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.move(p_hour TEXT) RETURNS TEXT LANGUAGE sql AS $$
  SELECT format('SELECT public.apply_outing_planning(%L, %L::jsonb, ''[]''::jsonb)',
    'aaaaaaaa-0000-4000-8000-00000000eeee',
    json_build_array(json_build_object('id', 'bbbbbbbb-0000-4000-8000-00000000eee1',
      'scheduled_for', '2099-06-01T' || p_hour || ':00Z')));
$$;
CREATE FUNCTION pg_temp.move_to(p_date TEXT) RETURNS TEXT LANGUAGE sql AS $$
  SELECT format('SELECT public.reschedule_outing_steps(%L, %L::jsonb)',
    'aaaaaaaa-0000-4000-8000-00000000eeee',
    json_build_array(json_build_object('id', 'bbbbbbbb-0000-4000-8000-00000000eee1',
      'scheduled_for', p_date)));
$$;
CREATE FUNCTION pg_temp.keep_place() RETURNS TEXT LANGUAGE sql AS $$
  SELECT 'SELECT public.decide_outing_step(''bbbbbbbb-0000-4000-8000-00000000eee2'',
    ''cccccccc-0000-4000-8000-00000000eee1'')';
$$;
CREATE FUNCTION pg_temp.invite(p_user UUID) RETURNS TEXT LANGUAGE sql AS $$
  SELECT format('SELECT public.invite_to_outing(%L, ARRAY[%L]::uuid[])',
    'aaaaaaaa-0000-4000-8000-00000000eeee', p_user);
$$;
CREATE FUNCTION pg_temp.set_date(p_date TEXT) RETURNS TEXT LANGUAGE sql AS $$
  SELECT format('SELECT public.set_outing_date(%L, %L)',
    'aaaaaaaa-0000-4000-8000-00000000eeee', p_date);
$$;
CREATE FUNCTION pg_temp.postpone(p_date TEXT) RETURNS TEXT LANGUAGE sql AS $$
  SELECT format('SELECT public.postpone_outing(%L, %L)',
    'aaaaaaaa-0000-4000-8000-00000000eeee', p_date);
$$;
CREATE FUNCTION pg_temp.allow(p_edit BOOLEAN, p_day BOOLEAN, p_invite BOOLEAN)
RETURNS VOID LANGUAGE sql AS $$
  UPDATE public.outings
  SET guests_can_edit = p_edit, guests_can_choose_day = p_day, guests_can_invite = p_invite
  WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee';
$$;

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES ('44444444-0000-4000-8000-00000000eeee', 'dave-rights@example.test',
        '{"full_name": "Dave Rights"}');
INSERT INTO public.friendships (user_id, friend_id, status)
VALUES ('22222222-2222-2222-2222-222222222222', '44444444-0000-4000-8000-00000000eeee', 'accepted');

INSERT INTO public.outings (id, title, created_by, status, start_date)
VALUES ('aaaaaaaa-0000-4000-8000-00000000eeee', 'Bowling',
        '11111111-1111-1111-1111-111111111111', 'planned', '2099-06-01T18:00:00Z');
INSERT INTO public.outing_participants (outing_id, user_id, status) VALUES
  ('aaaaaaaa-0000-4000-8000-00000000eeee', '11111111-1111-1111-1111-111111111111', 'accepted'),
  ('aaaaaaaa-0000-4000-8000-00000000eeee', '22222222-2222-2222-2222-222222222222', 'accepted'),
  ('aaaaaaaa-0000-4000-8000-00000000eeee', '33333333-3333-3333-3333-333333333333', 'invited')
ON CONFLICT (outing_id, user_id) DO UPDATE SET status = EXCLUDED.status;
INSERT INTO public.planned_outings (id, outing_id, title, scheduled_for, status, created_by) VALUES
  ('bbbbbbbb-0000-4000-8000-00000000eee1', 'aaaaaaaa-0000-4000-8000-00000000eeee', 'Bar',
   '2099-06-01T18:00:00Z', 'pending', '11111111-1111-1111-1111-111111111111'),
  ('bbbbbbbb-0000-4000-8000-00000000eee2', 'aaaaaaaa-0000-4000-8000-00000000eeee', 'Resto',
   '2099-06-01T20:00:00Z', 'pending', '11111111-1111-1111-1111-111111111111');
INSERT INTO public.outing_step_options (id, step_id, outing_id, title, proposed_by)
VALUES ('cccccccc-0000-4000-8000-00000000eee1', 'bbbbbbbb-0000-4000-8000-00000000eee2',
        'aaaaaaaa-0000-4000-8000-00000000eeee', 'Pizzeria', '11111111-1111-1111-1111-111111111111');
UPDATE public.planned_outings SET choice_status = 'open'
WHERE id = 'bbbbbbbb-0000-4000-8000-00000000eee2';
INSERT INTO public.outing_activities (id, outing_id, title, proposed_by)
VALUES ('dddddddd-0000-4000-8000-00000000eee1', 'aaaaaaaa-0000-4000-8000-00000000eeee', 'Karting',
        '22222222-2222-2222-2222-222222222222');
DELETE FROM public.notifications;
DELETE FROM public.notification_preferences;

-- By default ------------------------------------------------------------------
SELECT results_eq(
  $$ SELECT guests_can_edit, guests_can_choose_day, guests_can_invite FROM public.outings
     WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee' $$,
  $$ VALUES (true, false, false) $$,
  'the guests change the programme, the organizer keeps the day and the invitations'
);
SELECT ok(NOT has_function_privilege('anon', 'public.set_outing_date(uuid, timestamptz)', 'EXECUTE'),
  'anonymous visitors cannot choose a day');
SELECT ok(NOT has_function_privilege('anon', 'public.can_edit_outing(uuid)', 'EXECUTE'),
  'anonymous visitors cannot ask what they may change');

SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT lives_ok(pg_temp.move('17:30'), 'a guest changes the hour of a step');
SELECT lives_ok(pg_temp.postpone('2099-06-01T17:45:00Z'), 'a guest moves the first step later');
SELECT is((SELECT scheduled_for FROM public.planned_outings
  WHERE id = 'bbbbbbbb-0000-4000-8000-00000000eee1'), '2099-06-01T17:45:00Z'::TIMESTAMPTZ,
  'which moves with the meeting');
SELECT throws_ok(pg_temp.postpone('2099-06-02T18:00:00Z'), '22023', NULL,
  'but not to another day');
SELECT throws_ok(pg_temp.postpone('2099-06-02T02:00:00Z'), '42501', NULL,
  'even a few hours later, after midnight');
SELECT lives_ok(pg_temp.move('17:30'), 'and back');
SELECT throws_ok(pg_temp.move_to('2099-05-31T20:00:00Z'), '42501', NULL,
  'a guest does not bring the outing forward to another day with the hour of a step');
SELECT throws_ok(
  $$ SELECT public.place_outing_activity('dddddddd-0000-4000-8000-00000000eee1',
       '2099-05-31T20:00:00Z', 60) $$,
  '42501', NULL, 'nor with a new step');
SELECT lives_ok(pg_temp.move_to('2099-06-01T23:30:00Z'), 'a step can still go on after midnight');
SELECT lives_ok(pg_temp.move('17:30'), 'and come back');
SELECT lives_ok(pg_temp.keep_place(), 'a guest keeps a place for everybody');
SELECT lives_ok(
  $$ SELECT public.propose_step_option('bbbbbbbb-0000-4000-8000-00000000eee2', 'Crêperie') $$,
  'a guest proposes something else for a step already decided');
SELECT lives_ok(pg_temp.keep_place(), 'a guest keeps the first place again');
SELECT lives_ok(
  $$ SELECT public.reopen_outing_step('bbbbbbbb-0000-4000-8000-00000000eee2') $$,
  'a guest reopens the choice of a place');
SELECT throws_ok(pg_temp.set_date('2099-06-02T18:00:00Z'), '42501', NULL,
  'a guest does not choose the day');
SELECT throws_ok(
  $$ SELECT public.set_outing_days('aaaaaaaa-0000-4000-8000-00000000eeee', ARRAY['2099-06-05']::date[]) $$,
  '42501', NULL, 'nor the days to choose from');
SELECT throws_ok(pg_temp.invite('44444444-0000-4000-8000-00000000eeee'), '42501', NULL,
  'a guest does not invite a friend');
SELECT lives_ok(
  $$ SELECT public.remind_outing_guest('aaaaaaaa-0000-4000-8000-00000000eeee',
       '33333333-3333-3333-3333-333333333333') $$,
  'a guest reminds somebody who has not answered');
UPDATE public.outings SET title = 'Piraté', guests_can_invite = true
WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee';
RESET role;
SELECT results_eq(
  $$ SELECT title, guests_can_invite FROM public.outings
     WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee' $$,
  $$ VALUES ('Bowling'::TEXT, false) $$,
  'a guest changes neither the name nor the settings');
SELECT results_eq(
  $$ SELECT scheduled_for FROM public.planned_outings WHERE id = 'bbbbbbbb-0000-4000-8000-00000000eee1'
     UNION ALL SELECT start_date FROM public.outings WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee' $$,
  $$ VALUES ('2099-06-01T17:30:00Z'::TIMESTAMPTZ), ('2099-06-01T17:30:00Z'::TIMESTAMPTZ) $$,
  'the outing begins with its first step, even moved by a guest');
SELECT ok(
  (SELECT body LIKE public.display_name_of('22222222-2222-2222-2222-222222222222') || ' %'
   FROM public.notifications WHERE type = 'outing_reminder'),
  'the reminder names who sent it');

-- Somebody who has not said yes --------------------------------------------------
SELECT pg_temp.login('33333333-3333-3333-3333-333333333333');
SELECT throws_ok(pg_temp.move('19:00'), '42501', NULL, 'an invitee changes no hour');
SELECT throws_ok(pg_temp.keep_place(), '42501', NULL, 'an invitee keeps no place');
SELECT throws_ok(pg_temp.postpone('2099-06-01T19:00:00Z'), '42501', NULL, 'an invitee postpones nothing');
SELECT throws_ok(
  $$ SELECT public.remind_outing_guest('aaaaaaaa-0000-4000-8000-00000000eeee',
       '33333333-3333-3333-3333-333333333333') $$, '42501', NULL, 'an invitee reminds nobody');
DELETE FROM public.planned_outings WHERE id = 'bbbbbbbb-0000-4000-8000-00000000eee1';
RESET role;
SELECT is((SELECT count(*) FROM public.planned_outings
  WHERE outing_id = 'aaaaaaaa-0000-4000-8000-00000000eeee'), 2::BIGINT, 'an invitee removes no step');

-- Once the programme is closed ---------------------------------------------------
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT lives_ok($$ SELECT pg_temp.allow(false, false, false) $$, 'the organizer changes the settings');
RESET role;
SELECT is((SELECT guests_can_edit FROM public.outings
  WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee'), false, 'and they are saved');
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT throws_ok(pg_temp.move('19:00'), '42501', NULL, 'a guest no longer changes an hour');
SELECT throws_ok(pg_temp.keep_place(), '42501', NULL, 'nor keeps a place');
SELECT throws_ok(pg_temp.postpone('2099-06-01T19:00:00Z'), '42501', NULL, 'nor postpones the outing');
SELECT throws_ok(
  $$ SELECT public.reopen_outing_step('bbbbbbbb-0000-4000-8000-00000000eee2') $$,
  '42501', NULL, 'nor reopens a choice');
SELECT lives_ok(
  $$ SELECT public.choose_step_option('cccccccc-0000-4000-8000-00000000eee1', true) $$,
  'but still votes');
DELETE FROM public.planned_outings WHERE id = 'bbbbbbbb-0000-4000-8000-00000000eee1';
RESET role;
SELECT is((SELECT count(*) FROM public.planned_outings
  WHERE outing_id = 'aaaaaaaa-0000-4000-8000-00000000eeee'), 2::BIGINT,
  'a guest does not remove the step of somebody else');
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT lives_ok(pg_temp.move('18:00'), 'the organizer always changes the hours');
SELECT lives_ok(pg_temp.move_to('2099-05-31T20:00:00Z'), 'even to another day');
SELECT lives_ok(pg_temp.postpone('2099-06-01T17:00:00Z'), 'and postpones after midnight');
RESET role;

-- Once everything is open --------------------------------------------------------
SELECT pg_temp.allow(true, true, true);
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
DELETE FROM public.planned_outings WHERE id = 'bbbbbbbb-0000-4000-8000-00000000eee1';
SELECT lives_ok(
  $$ SELECT public.place_outing_activity('dddddddd-0000-4000-8000-00000000eee1',
       '2099-05-31T20:00:00Z', 60) $$,
  'a guest who chooses the day adds a step the day before');
DELETE FROM public.planned_outings WHERE activity_id = 'dddddddd-0000-4000-8000-00000000eee1';
SELECT lives_ok(pg_temp.set_date('2099-06-03T18:00:00Z'), 'a guest changes the day');
SELECT throws_ok(pg_temp.invite('99999999-9999-4999-8999-999999999999'), '42501', NULL,
  'a guest only invites their own friends');
SELECT is(public.invite_to_outing('aaaaaaaa-0000-4000-8000-00000000eeee',
  ARRAY['44444444-0000-4000-8000-00000000eeee']::uuid[]), 1, 'a guest invites a friend');
SELECT lives_ok(
  $$ SELECT public.set_outing_date('aaaaaaaa-0000-4000-8000-00000000eeee', NULL) $$,
  'a guest takes the day back');
SELECT lives_ok(
  $$ SELECT public.set_outing_days('aaaaaaaa-0000-4000-8000-00000000eeee', ARRAY['2099-06-05']::date[]) $$,
  'a guest changes the days to choose from');
RESET role;
SELECT is((SELECT count(*) FROM public.planned_outings
  WHERE outing_id = 'aaaaaaaa-0000-4000-8000-00000000eeee'), 1::BIGINT, 'a guest removed a step');
SELECT results_eq(
  $$ SELECT status::TEXT, start_date FROM public.outings
     WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee' $$,
  $$ VALUES ('draft'::TEXT, NULL::TIMESTAMPTZ) $$, 'an outing without a day is a draft again');
SELECT is((SELECT invited_by FROM public.outing_participants
  WHERE user_id = '44444444-0000-4000-8000-00000000eeee'),
  '22222222-2222-2222-2222-222222222222'::UUID, 'the invitation remembers who sent it');
SELECT ok(
  (SELECT body LIKE public.display_name_of('22222222-2222-2222-2222-222222222222') || ' t''invite %'
   FROM public.notifications WHERE user_id = '44444444-0000-4000-8000-00000000eeee'),
  'and so does its notification');

-- During the outing, the group is not held to the day it was planned ------------------
SELECT pg_temp.allow(true, false, false);
UPDATE public.outings SET status = 'ongoing', start_date = '2099-06-01T20:00:00Z'
WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee';
UPDATE public.planned_outings
SET started_at = NULL, finished_at = NULL, scheduled_for = '2099-06-01T20:00:00Z'
WHERE outing_id = 'aaaaaaaa-0000-4000-8000-00000000eeee';
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT lives_ok(pg_temp.postpone('2099-06-01T23:00:00Z'),
  'a guest takes the first step of an outing in progress past midnight');
RESET role;
SELECT is((SELECT start_date FROM public.outings WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee'),
  '2099-06-01T23:00:00Z'::TIMESTAMPTZ, 'which moves the meeting');
UPDATE public.outings SET guests_can_edit = false WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee';
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT throws_ok(pg_temp.postpone('2099-06-01T23:30:00Z'), '42501', NULL,
  'unless the programme is kept by the organizer');
RESET role;
UPDATE public.outings SET status = 'draft', start_date = NULL
WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee';
SELECT pg_temp.allow(true, true, true);

-- An outing that began, and a forged inviter ---------------------------------------
UPDATE public.outings SET status = 'ongoing' WHERE id = 'aaaaaaaa-0000-4000-8000-00000000eeee';
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT throws_ok(pg_temp.set_date('2099-06-09T18:00:00Z'), '22023', NULL,
  'a guest does not change the day of an outing that began');
RESET role;
SELECT pg_temp.allow(false, true, true);
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT throws_ok(
  $$ SELECT public.delay_outing_step('bbbbbbbb-0000-4000-8000-00000000eee2', 30) $$,
  '42501', NULL, 'nor delays it once the programme is kept by the organizer');
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT lives_ok(
  $$ SELECT public.delay_outing_step('bbbbbbbb-0000-4000-8000-00000000eee2', 30) $$,
  'who still can');
SELECT throws_ok(
  $$ INSERT INTO public.outing_participants (outing_id, user_id, status, invited_by)
     VALUES ('aaaaaaaa-0000-4000-8000-00000000eeee', '99999999-9999-4999-8999-999999999999',
             'invited', '22222222-2222-2222-2222-222222222222') $$,
  '42501', NULL, 'nobody invites in the name of somebody else');
RESET role;

SELECT * FROM finish();
ROLLBACK;
