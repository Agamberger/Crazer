-- ============================================================
-- pgTAP tests: an outing lived step by step (migration outing_live)
-- Run: npm run db:test. Outing of its own: Alice 1111… (organizer), Bob 2222… (accepted),
-- Charlie 3333… (invited).
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;
SELECT plan(69);

CREATE FUNCTION pg_temp.login(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  SELECT set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.outing() RETURNS UUID LANGUAGE sql IMMUTABLE AS
  $$ SELECT 'caaaaaaa-0000-4000-8000-000000000002'::uuid $$;
-- « Resto:done Bar:now Ciné:next »
CREATE FUNCTION pg_temp.steps() RETURNS TEXT LANGUAGE sql AS $$
  SELECT string_agg(title || ':' || CASE WHEN finished_at IS NOT NULL THEN 'done'
      WHEN started_at IS NOT NULL THEN 'now' ELSE 'next' END, ' ' ORDER BY id)
  FROM public.planned_outings WHERE outing_id = pg_temp.outing() AND status <> 'cancelled';
$$;
-- Minutes from now of a step.
CREATE FUNCTION pg_temp.at(p_title TEXT) RETURNS INTEGER LANGUAGE sql AS $$
  SELECT round(extract(epoch FROM scheduled_for - now()) / 60)::int
  FROM public.planned_outings WHERE outing_id = pg_temp.outing() AND title = p_title;
$$;

INSERT INTO public.outings (id, title, created_by, status, start_date)
VALUES (pg_temp.outing(), 'Ce soir', '11111111-1111-1111-1111-111111111111', 'planned',
        now() + INTERVAL '1 hour');
INSERT INTO public.outing_participants (outing_id, user_id, status) VALUES
  (pg_temp.outing(), '22222222-2222-2222-2222-222222222222', 'accepted'),
  (pg_temp.outing(), '33333333-3333-3333-3333-333333333333', 'invited');
INSERT INTO public.planned_outings (id, outing_id, title, scheduled_for, duration_min, created_by)
VALUES
  ('eaaaaaaa-0000-4000-8000-000000000001', pg_temp.outing(), 'Resto', now() + INTERVAL '60 min', 60, '11111111-1111-1111-1111-111111111111'),
  ('eaaaaaaa-0000-4000-8000-000000000002', pg_temp.outing(), 'Bar', now() + INTERVAL '120 min', 60, '11111111-1111-1111-1111-111111111111'),
  ('eaaaaaaa-0000-4000-8000-000000000003', pg_temp.outing(), 'Ciné', now() + INTERVAL '190 min', 60, '11111111-1111-1111-1111-111111111111');

SELECT pg_temp.login('33333333-3333-3333-3333-333333333333'); -- Charlie, only invited
SELECT throws_ok($$ SELECT public.start_outing(pg_temp.outing()) $$, '42501', NULL,
  'start : someone who has not accepted cannot');

SELECT pg_temp.login('22222222-2222-2222-2222-222222222222'); -- Bob
SELECT throws_ok($$ SELECT public.start_outing_step('eaaaaaaa-0000-4000-8000-000000000002') $$,
  '22023', NULL, 'step : not before the outing has started');
SELECT throws_ok($$ SELECT public.set_outing_presence(pg_temp.outing(), 'here') $$,
  '22023', NULL, 'presence : not before the outing has started');
SELECT lives_ok($$ SELECT public.start_outing(pg_temp.outing()) $$, 'start : any attendee can');
SELECT is((SELECT status::text FROM public.outings WHERE id = pg_temp.outing()), 'ongoing',
  'start : the outing is in progress');
SELECT is((SELECT start_date FROM public.outings WHERE id = pg_temp.outing()), now(),
  'start : earlier than planned, it begins now');
SELECT is(pg_temp.steps(), 'Resto:now Bar:next Ciné:next', 'start : with its first step');
SELECT is(pg_temp.at('Resto'), 0, 'start : which takes the real time');
SELECT is(pg_temp.at('Bar'), 120, 'start : the others keep theirs');
SELECT lives_ok($$ SELECT public.start_outing(pg_temp.outing()) $$,
  'start : a second tap changes nothing');

SELECT throws_ok($$ SELECT public.set_outing_presence(pg_temp.outing(), 'here',
  'eaaaaaaa-0000-4000-8000-000000000002') $$, '22023', NULL,
  'presence : not at a step the group is not at');
SELECT public.set_outing_presence(pg_temp.outing(), 'here', 'eaaaaaaa-0000-4000-8000-000000000001');
SELECT is((SELECT status FROM public.outing_presences WHERE user_id = auth.uid()
  AND outing_id = pg_temp.outing()), 'here', 'presence : I am here');
SELECT throws_ok($$ SELECT public.set_outing_presence(pg_temp.outing(), 'lost') $$,
  '23514', NULL, 'presence : an unknown state is refused');

SELECT public.delay_outing_step('eaaaaaaa-0000-4000-8000-000000000002', 30);
SELECT is(pg_temp.at('Bar'), 150, 'delay : the step is pushed');
SELECT is(pg_temp.at('Ciné'), 210, 'delay : the next one only as much as needed');
SELECT throws_ok($$ SELECT public.delay_outing_step('eaaaaaaa-0000-4000-8000-000000000001', 30) $$,
  '22023', NULL, 'delay : not a step that has started');
SELECT throws_ok($$ SELECT public.delay_outing_step('eaaaaaaa-0000-4000-8000-000000000002', 0) $$,
  '22023', NULL, 'delay : by some minutes');

SELECT public.start_outing_step('eaaaaaaa-0000-4000-8000-000000000003');
SELECT is(pg_temp.steps(), 'Resto:done Bar:next Ciné:now', 'step : any step can be the next one');
SELECT is((SELECT status FROM public.outing_presences WHERE user_id = auth.uid()
  AND outing_id = pg_temp.outing()), 'on_the_way', 'step : everybody goes there');
SELECT throws_ok($$ SELECT public.start_outing_step('eaaaaaaa-0000-4000-8000-000000000001') $$,
  '22023', NULL, 'step : a finished one does not start again');

SELECT throws_ok($$ UPDATE public.planned_outings SET started_at = now()
  WHERE outing_id = pg_temp.outing() $$, '42501', NULL, 'the progress is not written directly');
SELECT throws_ok($$ UPDATE public.outing_presences SET status = 'left' $$, '42501', NULL,
  'nor are the presences');
SELECT throws_ok($$ SELECT public.finish_outing(pg_temp.outing()) $$, '42501', NULL,
  'finish : not a guest');

SELECT pg_temp.login('33333333-3333-3333-3333-333333333333');
SELECT throws_ok($$ SELECT public.set_outing_presence(pg_temp.outing(), 'here') $$, '42501', NULL,
  'presence : not someone who has not accepted');

SELECT pg_temp.login('11111111-1111-1111-1111-111111111111'); -- Alice
SELECT public.set_outing_presence(pg_temp.outing(), 'left');
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT lives_ok($$ SELECT public.finish_outing(pg_temp.outing()) $$,
  'finish : a guest once the organizer went home');
SELECT is(pg_temp.steps(), 'Resto:done Bar:next Ciné:done', 'finish : the step in progress is done');
SELECT throws_ok($$ SELECT public.start_outing(pg_temp.outing()) $$, '22023', NULL,
  'finish : it cannot be started again');
SELECT lives_ok($$ SELECT public.resume_outing(pg_temp.outing()) $$, 'resume : it goes on');
SELECT is(pg_temp.steps(), 'Resto:done Bar:next Ciné:now', 'resume : where the group was');

SELECT set_config('role', 'postgres', true);
SELECT ok(NOT has_function_privilege('authenticated', 'public.move_outing_to_step(uuid,uuid)', 'execute')
  AND NOT has_function_privilege('authenticated', 'public.lock_live_outing(uuid,public.outing_status)', 'execute')
  AND NOT has_function_privilege('authenticated', 'public.assert_can_end_outing(public.outings)', 'execute')
  AND NOT has_function_privilege('anon', 'public.start_outing(uuid)', 'execute'),
  'the internal functions are closed');

-- ============================================================
-- Ended from the status of the outing, or with no step in progress
-- ============================================================
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
UPDATE public.outings SET status = 'done' WHERE id = pg_temp.outing();
SELECT is(pg_temp.steps(), 'Resto:done Bar:next Ciné:done',
  'status : ending it directly closes the step in progress too');
SELECT lives_ok($$ SELECT public.resume_outing(pg_temp.outing()) $$, 'status : and it can go on');
SELECT is(pg_temp.steps(), 'Resto:done Bar:next Ciné:now', 'status : where the group was');

DELETE FROM public.planned_outings WHERE id = 'eaaaaaaa-0000-4000-8000-000000000003';
SELECT public.finish_outing(pg_temp.outing());
SELECT public.resume_outing(pg_temp.outing());
SELECT is(pg_temp.steps(), 'Resto:done Bar:next',
  'resume : a step left long before the end is not reopened');

-- « +30 min » on a step already late counts from now.
SELECT set_config('role', 'postgres', true);
UPDATE public.outings SET start_date = now() - INTERVAL '3 hours' WHERE id = pg_temp.outing();
UPDATE public.planned_outings SET scheduled_for = now() - INTERVAL '60 min'
  WHERE id = 'eaaaaaaa-0000-4000-8000-000000000002';
INSERT INTO public.planned_outings (id, outing_id, title, scheduled_for, duration_min, created_by)
VALUES ('eaaaaaaa-0000-4000-8000-000000000004', pg_temp.outing(), 'Jeux', now() - INTERVAL '15 min',
        60, '11111111-1111-1111-1111-111111111111');
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT public.delay_outing_step('eaaaaaaa-0000-4000-8000-000000000002', 30);
SELECT is(pg_temp.at('Bar'), 30, 'delay : a late step is pushed from now');
SELECT is(pg_temp.at('Jeux'), 90, 'delay : and so are the next ones');
SELECT set_config('role', 'postgres', true);
UPDATE public.planned_outings SET status = 'skipped'
  WHERE id = 'eaaaaaaa-0000-4000-8000-000000000004';
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT throws_ok($$ SELECT public.delay_outing_step('eaaaaaaa-0000-4000-8000-000000000004', 30) $$,
  '22023', NULL, 'delay : not a step the group skips');
SELECT set_config('role', 'postgres', true);
UPDATE public.planned_outings SET status = 'pending'
  WHERE id = 'eaaaaaaa-0000-4000-8000-000000000004';

-- The planning of the day leaves what has started where it is.
SELECT public.start_outing_step('eaaaaaaa-0000-4000-8000-000000000002');
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT public.apply_outing_planning(pg_temp.outing(), jsonb_build_array(
  jsonb_build_object('id', 'eaaaaaaa-0000-4000-8000-000000000002',
    'scheduled_for', now() - INTERVAL '5 hours', 'duration_min', 45),
  jsonb_build_object('id', 'eaaaaaaa-0000-4000-8000-000000000004',
    'scheduled_for', now() + INTERVAL '2 hours', 'duration_min', 60)), '[]'::jsonb);
SELECT is(pg_temp.at('Bar'), 0, 'planning : a started step keeps its time');
SELECT is((SELECT duration_min FROM public.planned_outings
  WHERE id = 'eaaaaaaa-0000-4000-8000-000000000002'), 45, 'planning : its duration can change');
SELECT is(pg_temp.at('Jeux'), 120, 'planning : the others move');
SELECT is((SELECT start_date FROM public.outings WHERE id = pg_temp.outing()),
  now() - INTERVAL '3 hours', 'planning : nor does it move the start of the outing');

-- Something added before a step already lived pushes the steps to come only.
INSERT INTO public.outing_activities (id, outing_id, title, proposed_by)
VALUES ('eaaaaaaa-0000-4000-8000-00000000000a', pg_temp.outing(), 'Apéro',
        '11111111-1111-1111-1111-111111111111');
SELECT public.place_outing_activity('eaaaaaaa-0000-4000-8000-00000000000a',
  now() - INTERVAL '10 min', 60);
SELECT is(pg_temp.at('Bar'), 0, 'place : a started step keeps its time');
SELECT is(pg_temp.at('Jeux'), 120, 'place : a step to come only moves when it is pushed');

-- Forgotten: a guest can end it the next day.
SELECT public.set_outing_presence(pg_temp.outing(), 'on_the_way');
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT throws_ok($$ SELECT public.finish_outing(pg_temp.outing()) $$, '42501', NULL,
  'finish : not a guest the same evening');
SELECT set_config('role', 'postgres', true);
UPDATE public.outings SET start_date = now() - INTERVAL '25 hours' WHERE id = pg_temp.outing();
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT throws_ok($$ SELECT public.finish_outing(pg_temp.outing()) $$, '42501', NULL,
  'finish : nor the next day while a step is still planned');
SELECT is((SELECT o.lasts_until FROM public.outings o WHERE o.id = pg_temp.outing()),
  now() + INTERVAL '180 min', 'lasts_until : the end of the last step');
SELECT set_config('role', 'postgres', true);
UPDATE public.planned_outings SET scheduled_for = now() - INTERVAL '25 hours'
  WHERE outing_id = pg_temp.outing();
SELECT is((SELECT o.lasts_until FROM public.outings o WHERE o.id = pg_temp.outing()),
  now() - INTERVAL '24 hours', 'lasts_until : whatever step ends last');
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT lives_ok($$ SELECT public.finish_outing(pg_temp.outing()) $$,
  'finish : anybody once it was forgotten');

-- ============================================================
-- Status changed by hand, and steps the group skips
-- ============================================================
SELECT set_config('role', 'postgres', true);
CREATE FUNCTION pg_temp.other_steps() RETURNS TEXT LANGUAGE sql AS $$
  SELECT string_agg(title || ':' || CASE WHEN finished_at IS NOT NULL THEN 'done'
    WHEN started_at IS NOT NULL THEN 'now' ELSE 'next' END, ' ' ORDER BY id)
  FROM public.planned_outings WHERE outing_id = 'faaaaaaa-0000-4000-8000-000000000000';
$$;
INSERT INTO public.outings (id, title, created_by, status, start_date)
VALUES ('faaaaaaa-0000-4000-8000-000000000000', 'Demain', '11111111-1111-1111-1111-111111111111',
        'planned', now() + INTERVAL '1 day');
INSERT INTO public.planned_outings
  (id, outing_id, title, scheduled_for, duration_min, status, created_by)
VALUES
  ('faaaaaaa-0000-4000-8000-000000000001', 'faaaaaaa-0000-4000-8000-000000000000', 'Apéro',
   now() + INTERVAL '1 day', 60, 'skipped', '11111111-1111-1111-1111-111111111111'),
  ('faaaaaaa-0000-4000-8000-000000000002', 'faaaaaaa-0000-4000-8000-000000000000', 'Resto',
   now() + INTERVAL '25 hours', 60, 'pending', '11111111-1111-1111-1111-111111111111'),
  ('faaaaaaa-0000-4000-8000-000000000003', 'faaaaaaa-0000-4000-8000-000000000000', 'Bar',
   now() + INTERVAL '26 hours', 60, 'pending', '11111111-1111-1111-1111-111111111111');

SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
UPDATE public.outings SET status = 'ongoing' WHERE id = 'faaaaaaa-0000-4000-8000-000000000000';
SELECT lives_ok(
  $$ SELECT public.start_outing_step('faaaaaaa-0000-4000-8000-000000000002') $$,
  'status : « en cours » before its date, its steps can start');
SELECT is(pg_temp.other_steps(), 'Apéro:next Resto:now Bar:next', 'status : and the step began');
SELECT is((SELECT scheduled_for FROM public.planned_outings
  WHERE id = 'faaaaaaa-0000-4000-8000-000000000003'), now() + INTERVAL '26 hours',
  'status : the next steps keep their time');

SELECT public.set_outing_presence('faaaaaaa-0000-4000-8000-000000000000', 'left');
UPDATE public.outings SET status = 'planned' WHERE id = 'faaaaaaa-0000-4000-8000-000000000000';
SELECT is(pg_temp.other_steps(), 'Apéro:next Resto:next Bar:next',
  'status : « planifiée » again, nothing is in progress');
SELECT is((SELECT count(*)::int FROM public.outing_presences
  WHERE outing_id = 'faaaaaaa-0000-4000-8000-000000000000'), 0,
  'status : and nobody has gone home');
SELECT is((SELECT start_date FROM public.outings
  WHERE id = 'faaaaaaa-0000-4000-8000-000000000000'), now() + INTERVAL '1 day',
  'false start : the outing gets its planned date back');
SELECT is((SELECT scheduled_for FROM public.planned_outings
  WHERE id = 'faaaaaaa-0000-4000-8000-000000000002'), now() + INTERVAL '25 hours',
  'false start : and so does its step');
SELECT public.start_outing('faaaaaaa-0000-4000-8000-000000000000');
SELECT is(pg_temp.other_steps(), 'Apéro:next Resto:now Bar:next',
  'start : the same first step, without the one the group skips');
SELECT throws_ok(
  $$ SELECT public.start_outing_step('faaaaaaa-0000-4000-8000-000000000001') $$,
  '22023', NULL, 'step : a skipped one does not start');
SELECT lives_ok($$ UPDATE public.outings SET status = 'planned', start_date = now() + INTERVAL '3 days'
  WHERE id = 'faaaaaaa-0000-4000-8000-000000000000' $$,
  'false start : another day can be chosen at the same time');
SELECT is((SELECT start_date FROM public.outings
  WHERE id = 'faaaaaaa-0000-4000-8000-000000000000'), now() + INTERVAL '3 days',
  'false start : and it is the one kept');

-- Without a date, a step the group skips, and its wish.
SELECT set_config('role', 'postgres', true);
INSERT INTO public.outings (id, title, created_by, status)
VALUES ('fbbbbbbb-0000-4000-8000-000000000000', 'Un jour', '11111111-1111-1111-1111-111111111111', 'draft');
INSERT INTO public.outing_activities (id, outing_id, title, proposed_by)
VALUES ('fbbbbbbb-0000-4000-8000-00000000000a', 'fbbbbbbb-0000-4000-8000-000000000000', 'Resto',
        '11111111-1111-1111-1111-111111111111');
INSERT INTO public.planned_outings
  (id, outing_id, activity_id, place_id, title, scheduled_for, duration_min, status, created_by)
VALUES
  ('fbbbbbbb-0000-4000-8000-000000000001', 'fbbbbbbb-0000-4000-8000-000000000000',
   'fbbbbbbb-0000-4000-8000-00000000000a', (SELECT id FROM public.places LIMIT 1), 'Resto',
   now() + INTERVAL '2 hours', 60, 'skipped', '11111111-1111-1111-1111-111111111111');
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT is((SELECT count(*)::int FROM public.outing_map_places('fbbbbbbb-0000-4000-8000-000000000000')),
  0, 'skipped : its place leaves the map');
SELECT lives_ok($$ SELECT public.place_outing_activity('fbbbbbbb-0000-4000-8000-00000000000a',
  now() + INTERVAL '90 min', 60) $$, 'skipped : its wish can be placed again');
SELECT is((SELECT scheduled_for FROM public.planned_outings
  WHERE id = 'fbbbbbbb-0000-4000-8000-000000000001'), now() + INTERVAL '2 hours',
  'skipped : and it is not pushed by the new step');
UPDATE public.outings SET status = 'ongoing' WHERE id = 'fbbbbbbb-0000-4000-8000-000000000000';
SELECT is((SELECT start_date FROM public.outings WHERE id = 'fbbbbbbb-0000-4000-8000-000000000000'),
  now(), 'undated : set « en cours » by hand, it begins now');
UPDATE public.outings SET status = 'draft' WHERE id = 'fbbbbbbb-0000-4000-8000-000000000000';
SELECT is((SELECT start_date FROM public.outings WHERE id = 'fbbbbbbb-0000-4000-8000-000000000000'),
  NULL, 'undated : set back, it has no date again');

-- « En fait, on continue » : only while the outing is recent.
SELECT set_config('role', 'postgres', true);
DELETE FROM public.outing_days WHERE outing_id = pg_temp.outing();
INSERT INTO public.outing_days (outing_id, day)
SELECT pg_temp.outing(), ((now() - INTERVAL '25 hours') AT TIME ZONE 'Europe/Paris')::date + n
FROM unnest(ARRAY[0, 1, 5]) AS n;
UPDATE public.outings SET status = 'done', start_date = now() - INTERVAL '25 hours'
  WHERE id = pg_temp.outing();
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT is((SELECT o.lasts_until FROM public.outings o WHERE o.id = pg_temp.outing()),
  now() - INTERVAL '1 hour', 'lasts_until : the days proposed in a row, not the one after a gap');
SELECT lives_ok($$ SELECT public.resume_outing(pg_temp.outing()) $$,
  'resume : a week-end goes on the next day');
SELECT set_config('role', 'postgres', true);
DELETE FROM public.outing_days WHERE outing_id = pg_temp.outing();
UPDATE public.outings SET status = 'done' WHERE id = pg_temp.outing();
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT throws_ok($$ SELECT public.resume_outing(pg_temp.outing()) $$, '22023', NULL,
  'resume : not the next day');
SELECT set_config('role', 'postgres', true);
UPDATE public.outings SET outing_type = 'holidays' WHERE id = pg_temp.outing();
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT lives_ok($$ SELECT public.resume_outing(pg_temp.outing()) $$, 'resume : but holidays go on');
SELECT is((SELECT has_table_privilege('authenticated', 'public.outing_planned_times', 'select')),
  false, 'the planned times kept aside are closed');

SELECT set_config('role', 'postgres', true);
SELECT * FROM finish();
ROLLBACK;
