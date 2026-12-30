-- ============================================================
-- pgTAP tests: votes on the moments of the calendar (vote_outing_slots)
-- Run: npm run db:test  (supabase test db, local stack required)
--
-- Seed accounts: Alice 1111… (organizer), Bob 2222… (accepted friend of Alice), Charlie 3333….
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(16);

CREATE FUNCTION pg_temp.login(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  SELECT set_config('role', 'authenticated', true);
$$;

CREATE FUNCTION pg_temp.outing() RETURNS UUID LANGUAGE sql AS $$
  SELECT current_setting('test.outing')::UUID;
$$;

CREATE FUNCTION pg_temp.slot(p_offset INT, p_start TEXT, p_end TEXT) RETURNS JSONB LANGUAGE sql AS $$
  SELECT jsonb_build_object('day', CURRENT_DATE + p_offset, 'start', p_start, 'end', p_end);
$$;

CREATE FUNCTION pg_temp.day_offsets() RETURNS INT[] LANGUAGE sql AS $$
  SELECT ARRAY(SELECT day - CURRENT_DATE FROM public.outing_days
               WHERE outing_id = pg_temp.outing() ORDER BY day);
$$;

SELECT pg_temp.login('11111111-1111-1111-1111-111111111111'); -- Alice
SELECT set_config('test.outing', public.create_outing_with_invites(
  'Votes', ARRAY[CURRENT_DATE + 5], jsonb_build_array(pg_temp.slot(5, '18:00', '23:00')),
  ARRAY['22222222-2222-2222-2222-222222222222']::UUID[])::TEXT, true);

SELECT pg_temp.login('22222222-2222-2222-2222-222222222222'); -- Bob
SELECT throws_ok(
  $$ SELECT public.vote_outing_slots(pg_temp.outing(), '[]'::jsonb) $$,
  '42501', NULL, 'vote : a pending invitee answers the invitation first'
);

SELECT public.respond_to_outing_invitation(pg_temp.outing(), 'accepted', '[]'::jsonb);

SELECT lives_ok(
  $$ SELECT public.vote_outing_slots(pg_temp.outing(), jsonb_build_array(
       pg_temp.slot(5, '18:00', '23:00'), pg_temp.slot(7, '12:00', '18:00'))) $$,
  'vote : an attendee can propose a day'
);
SELECT is(pg_temp.day_offsets(), ARRAY[5, 7], 'vote : the day is proposed to the group');
SELECT is(
  (SELECT count(*)::INT FROM public.outing_availabilities
   WHERE outing_id = pg_temp.outing() AND user_id = '22222222-2222-2222-2222-222222222222'),
  2, 'vote : the votes are saved'
);

SELECT throws_ok(
  $$ SELECT public.vote_outing_slots(pg_temp.outing(),
       jsonb_build_array(pg_temp.slot(-1, '18:00', '23:00'))) $$,
  '22023', NULL, 'vote : a day in the past is refused'
);
SELECT throws_ok(
  $$ SELECT public.vote_outing_slots(pg_temp.outing(),
       jsonb_build_array(pg_temp.slot(400, '18:00', '23:00'))) $$,
  '22023', NULL, 'vote : a day in more than a year is refused'
);
SELECT throws_ok(
  $$ SELECT public.vote_outing_slots(pg_temp.outing(), '{}'::jsonb) $$,
  '22023', NULL, 'vote : the slots are a list'
);

SELECT lives_ok(
  $$ SELECT public.vote_outing_slots(pg_temp.outing(), '[]'::jsonb) $$,
  'vote : every vote can be taken back'
);
SELECT is(pg_temp.day_offsets(), ARRAY[5],
  'vote : a day without any vote is no longer proposed, the day of somebody else stays');

SELECT pg_temp.login('11111111-1111-1111-1111-111111111111'); -- Alice
SELECT public.set_outing_days(pg_temp.outing(), ARRAY[CURRENT_DATE + 5, CURRENT_DATE + 6]);
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222'); -- Bob
SELECT public.vote_outing_slots(pg_temp.outing(), jsonb_build_array(
  pg_temp.slot(6, '18:00', '23:00'), pg_temp.slot(7, '18:00', '23:00')));
SELECT public.vote_outing_slots(pg_temp.outing(), '[]'::jsonb);
SELECT is(pg_temp.day_offsets(), ARRAY[5, 6],
  'vote : a day the organizer proposed without being free stays');
SELECT pg_temp.login('11111111-1111-1111-1111-111111111111'); -- Alice
SELECT public.vote_outing_slots(pg_temp.outing(), jsonb_build_array(
  pg_temp.slot(5, '18:00', '23:00'), pg_temp.slot(6, '18:00', '23:00')));
SELECT is(pg_temp.day_offsets(), ARRAY[5, 6], 'vote : the organizer votes for their own day');
SELECT public.vote_outing_slots(pg_temp.outing(),
  jsonb_build_array(pg_temp.slot(5, '18:00', '23:00')));
SELECT is(pg_temp.day_offsets(), ARRAY[5], 'vote : and withdraws it by taking their vote back');

SELECT pg_temp.login('33333333-3333-3333-3333-333333333333'); -- Charlie
SELECT throws_ok(
  format($$ SELECT public.vote_outing_slots('%s', '[]'::jsonb) $$, current_setting('test.outing')),
  '42501', NULL, 'vote : somebody outside the outing is refused'
);

SELECT pg_temp.login('11111111-1111-1111-1111-111111111111'); -- Alice
UPDATE public.outings SET start_date = now() + INTERVAL '5 days', status = 'planned'
WHERE id = pg_temp.outing();

SELECT pg_temp.login('22222222-2222-2222-2222-222222222222'); -- Bob
SELECT throws_ok(
  $$ SELECT public.vote_outing_slots(pg_temp.outing(),
       jsonb_build_array(pg_temp.slot(8, '18:00', '23:00'))) $$,
  '22023', NULL, 'vote : no day is proposed once the date is chosen'
);
SELECT is(pg_temp.day_offsets(), ARRAY[5], 'vote : the days did not change');

SELECT set_config('role', 'anon', true);
SELECT throws_ok(
  $$ SELECT public.vote_outing_slots('00000000-0000-0000-0000-000000000000', '[]'::jsonb) $$,
  '42501', NULL, 'vote : signed out, it is refused'
);

SELECT * FROM finish();
ROLLBACK;
