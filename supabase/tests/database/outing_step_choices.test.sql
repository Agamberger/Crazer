-- ============================================================
-- pgTAP tests: options of a step (migrations outing_step_choices, outing_step_several_votes)
-- Run: npm run db:test  (supabase test db, local stack required)
--
-- Seed: outing c4444… : Alice 1111… (organizer), Bob 2222… and Charlie 3333… (accepted),
-- step e3333…. Outing c2222… (Alice): Bob only invited, Charlie not a member.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(46);

CREATE FUNCTION pg_temp.login(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  SELECT set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.option(p_title TEXT) RETURNS UUID LANGUAGE sql AS $$
  SELECT id FROM public.outing_step_options WHERE title = p_title AND step_id IN (
    'e3333333-3333-3333-3333-333333333333', 'e9999999-9999-9999-9999-999999999999');
$$;
-- The options a member wants at the step e3333…, and the one of their group.
CREATE FUNCTION pg_temp.wanted(p_user UUID) RETURNS TEXT LANGUAGE sql AS $$
  SELECT string_agg(o.title, ', ' ORDER BY o.title) FROM public.outing_step_votes v
  JOIN public.outing_step_options o ON o.id = v.option_id
  WHERE v.user_id = p_user AND v.step_id = 'e3333333-3333-3333-3333-333333333333';
$$;
CREATE FUNCTION pg_temp.my_group(p_user UUID) RETURNS TEXT LANGUAGE sql AS $$
  SELECT string_agg(o.title, ', ') FROM public.outing_step_votes v
  JOIN public.outing_step_options o ON o.id = v.option_id
  WHERE v.user_id = p_user AND v.is_group
    AND v.step_id = 'e3333333-3333-3333-3333-333333333333';
$$;
CREATE FUNCTION pg_temp.state() RETURNS TEXT LANGUAGE sql AS $$
  SELECT choice_status FROM public.planned_outings
  WHERE id = 'e3333333-3333-3333-3333-333333333333';
$$;

-- A step with its place, created by Alice; and a step of c2222…, where Bob is only invited.
UPDATE public.planned_outings SET place_id = NULL WHERE id = 'e3333333-3333-3333-3333-333333333333';
INSERT INTO public.planned_outings (id, outing_id, title, place_id, scheduled_for, created_by)
VALUES
  ('e9999999-9999-9999-9999-999999999999', 'c4444444-4444-4444-4444-444444444444',
   'Le Burger', 'b1111111-1111-1111-1111-111111111111', now() + INTERVAL '10 days',
   '11111111-1111-1111-1111-111111111111'),
  ('e8888888-8888-8888-8888-888888888888', 'c2222222-2222-2222-2222-222222222222',
   'Resto', NULL, now() + INTERVAL '10 days', '11111111-1111-1111-1111-111111111111');

-- Only Alice decides here; what the guests may do otherwise is in outing_rights.test.sql.
UPDATE public.outings SET guests_can_edit = false
WHERE id = 'c4444444-4444-4444-4444-444444444444';

-- ============================================================
-- 1. Proposing and choosing
-- ============================================================
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222'); -- Bob

SELECT lives_ok(
  $$ SELECT public.propose_step_option('e3333333-3333-3333-3333-333333333333', ' Ramen ') $$,
  'propose : an attendee adds an option');
SELECT is(pg_temp.state(), 'open', 'propose : the step becomes a question');
SELECT is(
  (SELECT option_id FROM public.outing_step_votes WHERE user_id = auth.uid()
    AND step_id = 'e3333333-3333-3333-3333-333333333333'),
  pg_temp.option('Ramen'), 'propose : its author chooses it');
SELECT throws_ok(
  $$ SELECT public.propose_step_option('e3333333-3333-3333-3333-333333333333', '   ') $$,
  '23514', NULL, 'propose : an empty title is refused');
SELECT throws_ok(
  $$ SELECT public.propose_step_option('e8888888-8888-8888-8888-888888888888', 'Pizza') $$,
  '42501', NULL, 'propose : someone who has not accepted cannot');
SELECT throws_ok(
  $$ SELECT public.propose_step_option('e9999999-9999-9999-9999-999999999999', 'Pizza') $$,
  '42501', NULL, 'propose : a guest cannot reopen a step that has its place');

SELECT pg_temp.login('33333333-3333-3333-3333-333333333333'); -- Charlie

SELECT public.propose_step_option('e3333333-3333-3333-3333-333333333333', 'ramen');
SELECT is((SELECT count(*)::int FROM public.outing_step_options
  WHERE step_id = 'e3333333-3333-3333-3333-333333333333'), 1,
  'propose : the same title is not added twice');
SELECT is((SELECT count(*)::int FROM public.outing_step_votes
  WHERE option_id = pg_temp.option('Ramen')), 2, 'propose : … it is chosen instead');

SELECT public.propose_step_option('e3333333-3333-3333-3333-333333333333', 'Pizza',
  'b1111111-1111-1111-1111-111111111111');
SELECT is((SELECT count(*)::int FROM public.outing_step_votes WHERE user_id = auth.uid()
    AND step_id = 'e3333333-3333-3333-3333-333333333333'), 2,
  'choose : a person can want several options');
SELECT lives_ok($$ SELECT public.choose_step_option(pg_temp.option('Pizza'), true) $$,
  'choose : wanting the same option again changes nothing');
SELECT lives_ok($$ SELECT public.choose_step_option(pg_temp.option('Pizza'), false) $$,
  'choose : a choice can be withdrawn');
SELECT is((SELECT count(*)::int FROM public.outing_step_votes WHERE user_id = auth.uid()
    AND step_id = 'e3333333-3333-3333-3333-333333333333'), 1,
  'choose : … and the others are kept');
SELECT throws_ok(
  $$ INSERT INTO public.outing_step_votes (step_id, user_id, option_id, outing_id)
     VALUES ('e3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111',
             pg_temp.option('Pizza'), 'c4444444-4444-4444-4444-444444444444') $$,
  '42501', NULL, 'choose : nobody votes for someone else (no direct write)');
SELECT throws_ok(
  $$ UPDATE public.planned_outings SET choice_status = 'decided'
     WHERE id = 'e3333333-3333-3333-3333-333333333333' $$,
  '42501', NULL, 'decide : the status cannot be written directly');
SELECT throws_ok(
  $$ SELECT public.decide_outing_step('e3333333-3333-3333-3333-333333333333',
       pg_temp.option('Pizza')) $$,
  '42501', NULL, 'decide : only the organizer decides');

-- ============================================================
-- 2. Deciding, splitting, reopening
-- ============================================================
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111'); -- Alice

SELECT throws_ok(
  $$ SELECT public.decide_outing_step('e3333333-3333-3333-3333-333333333333') $$,
  '22023', NULL, 'split : needs two chosen options');
SELECT throws_ok(
  $$ SELECT public.decide_outing_step('e9999999-9999-9999-9999-999999999999',
       pg_temp.option('Pizza')) $$,
  '22023', NULL, 'decide : the option must belong to the step');
SELECT public.decide_outing_step('e3333333-3333-3333-3333-333333333333', pg_temp.option('Pizza'));
SELECT is(
  (SELECT row(choice_status, decided_option_id, place_id)::text FROM public.planned_outings
   WHERE id = 'e3333333-3333-3333-3333-333333333333'),
  row('decided', pg_temp.option('Pizza'), 'b1111111-1111-1111-1111-111111111111'::uuid)::text,
  'decide : the step takes the place of the option');
SELECT throws_ok($$ SELECT public.choose_step_option(pg_temp.option('Ramen'), true) $$,
  '22023', NULL, 'choose : not once decided');

SELECT public.reopen_outing_step('e3333333-3333-3333-3333-333333333333');
SELECT is(
  (SELECT row(choice_status, decided_option_id, place_id)::text FROM public.planned_outings
   WHERE id = 'e3333333-3333-3333-3333-333333333333'),
  row('open', NULL::uuid, NULL::uuid)::text, 'reopen : back to the question, without place');

-- Bob and Charlie want Ramen; Alice wants both.
SELECT public.choose_step_option(pg_temp.option('Pizza'), true);
SELECT public.choose_step_option(pg_temp.option('Ramen'), true);
SELECT throws_ok(
  $$ SELECT public.decide_outing_step('e3333333-3333-3333-3333-333333333333') $$,
  '22023', NULL, 'split : not when the same option suits everybody');

SELECT public.choose_step_option(pg_temp.option('Ramen'), false);
SELECT pg_temp.login('33333333-3333-3333-3333-333333333333');
SELECT public.choose_step_option(pg_temp.option('Pizza'), true);
RESET ROLE;
-- Everything has the same time in one transaction.
UPDATE public.outing_step_options SET created_at = created_at - INTERVAL '1 hour'
WHERE id = pg_temp.option('Ramen');
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
-- Ramen: Bob, Charlie. Pizza: Alice, Charlie.
SELECT lives_ok($$ SELECT public.decide_outing_step('e3333333-3333-3333-3333-333333333333') $$,
  'split : two chosen options');
SELECT is(pg_temp.state(), 'split', 'split : the step is split');
SELECT is(pg_temp.my_group('33333333-3333-3333-3333-333333333333'), 'Ramen',
  'split : level, someone who wants both goes to the first one proposed');
SELECT is(pg_temp.my_group('11111111-1111-1111-1111-111111111111'), 'Pizza',
  'split : the others go where they want');
SELECT lives_ok($$ SELECT public.choose_step_option(pg_temp.option('Ramen'), true) $$,
  'split : someone can still change group');
SELECT is(pg_temp.my_group('11111111-1111-1111-1111-111111111111'), 'Ramen',
  'split : … and is in one group only');
SELECT public.decide_outing_step('e3333333-3333-3333-3333-333333333333');
SELECT is(pg_temp.my_group('11111111-1111-1111-1111-111111111111'), 'Ramen',
  'split : splitting twice keeps the groups people joined');

SELECT public.reopen_outing_step('e3333333-3333-3333-3333-333333333333');
SELECT is((SELECT count(*)::int FROM public.outing_step_votes WHERE is_group), 0,
  'reopen : no more groups');
SELECT is(pg_temp.wanted('33333333-3333-3333-3333-333333333333'), 'Pizza, Ramen',
  'reopen : everybody finds all their choices back');
SELECT public.choose_step_option(pg_temp.option('Ramen'), false);
SELECT public.decide_outing_step('e3333333-3333-3333-3333-333333333333');

SELECT public.propose_step_option('e9999999-9999-9999-9999-999999999999', 'Tacos');
SELECT is((SELECT place_id FROM public.outing_step_options WHERE title = 'Le Burger'),
  'b1111111-1111-1111-1111-111111111111'::uuid,
  'propose : the place the step had becomes its first option');

SELECT is((SELECT count(*)::int FROM public.outing_map_places('c4444444-4444-4444-4444-444444444444')
  WHERE id = 'b1111111-1111-1111-1111-111111111111' AND latitude IS NOT NULL), 1,
  'map : a place is listed once, with its position');

-- ============================================================
-- Same name at two places, and the name shown once decided
-- ============================================================
SELECT public.propose_step_option('e3333333-3333-3333-3333-333333333333', 'Pizza',
  'b2222222-2222-2222-2222-222222222222');
SELECT is((SELECT o.place_id FROM public.outing_step_votes v
    JOIN public.outing_step_options o ON o.id = v.option_id
    WHERE v.user_id = auth.uid() AND v.is_group
      AND v.step_id = 'e3333333-3333-3333-3333-333333333333'),
  'b2222222-2222-2222-2222-222222222222'::uuid,
  'propose : another place with the same name is another option');
SELECT public.propose_step_option('e3333333-3333-3333-3333-333333333333', 'pizza',
  'b2222222-2222-2222-2222-222222222222');
SELECT is((SELECT count(*)::int FROM public.outing_step_options
  WHERE step_id = 'e3333333-3333-3333-3333-333333333333' AND lower(title) = 'pizza'), 2,
  'propose : … and the same place is not added twice');

SELECT public.decide_outing_step('e9999999-9999-9999-9999-999999999999', pg_temp.option('Tacos'));
SELECT is((SELECT title FROM public.planned_outings
  WHERE id = 'e9999999-9999-9999-9999-999999999999'), 'Tacos',
  'decide : the step takes the name of the option, for every screen');
SELECT public.decide_outing_step('e9999999-9999-9999-9999-999999999999',
  pg_temp.option('Le Burger'));
SELECT public.decide_outing_step('e9999999-9999-9999-9999-999999999999', pg_temp.option('Tacos'));
SELECT public.reopen_outing_step('e9999999-9999-9999-9999-999999999999');
SELECT is((SELECT title FROM public.planned_outings
  WHERE id = 'e9999999-9999-9999-9999-999999999999'), 'Le Burger',
  'reopen : the step finds its own name back');
SELECT public.decide_outing_step('e9999999-9999-9999-9999-999999999999', pg_temp.option('Tacos'));
SELECT public.propose_step_option('e9999999-9999-9999-9999-999999999999', 'Sushi');
SELECT is((SELECT title FROM public.planned_outings
  WHERE id = 'e9999999-9999-9999-9999-999999999999'), 'Le Burger',
  'propose : reopening a decided step too');
SELECT throws_ok(
  $$ UPDATE public.planned_outings SET question_title = 'x'
     WHERE id = 'e9999999-9999-9999-9999-999999999999' $$,
  '42501', NULL, 'decide : the kept name cannot be written directly');

-- What the group has done, or gave up, is no longer put to the vote.
RESET ROLE;
UPDATE public.planned_outings SET started_at = now()
WHERE id = 'e9999999-9999-9999-9999-999999999999';
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT lives_ok($$ SELECT public.propose_step_option('e9999999-9999-9999-9999-999999999999', 'Crêpes') $$,
  'over : the step in progress can still change');
RESET ROLE;
UPDATE public.planned_outings SET finished_at = now()
WHERE id = 'e9999999-9999-9999-9999-999999999999';
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT throws_ok($$ SELECT public.propose_step_option('e9999999-9999-9999-9999-999999999999', 'Thaï') $$,
  '22023', NULL, 'over : a finished step has no more options');
RESET ROLE;
UPDATE public.planned_outings SET started_at = NULL, finished_at = NULL, status = 'skipped'
WHERE id = 'e9999999-9999-9999-9999-999999999999';
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT throws_ok(
  $$ SELECT public.decide_outing_step('e9999999-9999-9999-9999-999999999999', pg_temp.option('Tacos')) $$,
  '22023', NULL, 'over : nor does a step the group skips');
RESET ROLE;
UPDATE public.planned_outings SET status = 'cancelled'
WHERE id = 'e9999999-9999-9999-9999-999999999999';
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111');
SELECT throws_ok($$ SELECT public.reopen_outing_step('e9999999-9999-9999-9999-999999999999') $$,
  '22023', NULL, 'over : nor does a cancelled one');

-- ============================================================
-- 3. Outsiders, and deleted data
-- ============================================================
RESET ROLE;
DELETE FROM public.outing_participants
WHERE outing_id = 'c4444444-4444-4444-4444-444444444444'
  AND user_id = '33333333-3333-3333-3333-333333333333';
SELECT pg_temp.login('33333333-3333-3333-3333-333333333333');
SELECT is((SELECT count(*)::int FROM public.outing_step_options)
  + (SELECT count(*)::int FROM public.outing_step_votes), 0,
  'rls : an outsider sees neither options nor choices');
SELECT throws_ok(
  $$ SELECT public.lock_outing_step('e3333333-3333-3333-3333-333333333333', false) $$,
  '42501', NULL, 'rls : the internal helper is not callable');
SELECT throws_ok(
  $$ SELECT public.save_step_vote(s, 'e3333333-3333-3333-3333-333333333333')
     FROM (SELECT NULL::public.planned_outings AS s) x $$,
  '42501', NULL, 'rls : nor is the one that saves a vote');

RESET ROLE;
DELETE FROM public.planned_outings WHERE id = 'e3333333-3333-3333-3333-333333333333';
SELECT is((SELECT count(*)::int FROM public.outing_step_votes
  WHERE step_id = 'e3333333-3333-3333-3333-333333333333'), 0,
  'delete : options and choices go with their step');

SELECT * FROM finish();
ROLLBACK;
