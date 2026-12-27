-- ============================================================
-- pgTAP tests: an outing lived step by step (migration outing_live)
-- Run: npm run db:test. Outing of its own: Alice 1111… (organizer), Bob 2222… (accepted),
-- Charlie 3333… (invited).
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;
SELECT plan(42);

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

-- Forgotten: a guest can end it the next day.
SELECT public.set_outing_presence(pg_temp.outing(), 'on_the_way');
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT throws_ok($$ SELECT public.finish_outing(pg_temp.outing()) $$, '42501', NULL,
  'finish : not a guest the same evening');
SELECT set_config('role', 'postgres', true);
UPDATE public.outings SET start_date = now() - INTERVAL '25 hours' WHERE id = pg_temp.outing();
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222');
SELECT lives_ok($$ SELECT public.finish_outing(pg_temp.outing()) $$,
  'finish : anybody once it was forgotten');

SELECT set_config('role', 'postgres', true);
SELECT * FROM finish();
ROLLBACK;
