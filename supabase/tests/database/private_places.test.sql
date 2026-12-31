-- ============================================================
-- pgTAP tests: private places (migration private_places)
-- Run: npm run db:test  (supabase test db, local stack required)
--
-- Seed: outing c4444… : Alice 1111… (organizer), Bob 2222… and Charlie 3333… (accepted), step
-- e3333…. Outing c2222… (Alice): Bob only invited, Charlie not a member.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(19);

CREATE FUNCTION pg_temp.login(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  SELECT set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.address() RETURNS TEXT LANGUAGE sql AS $$
  SELECT address FROM public.places WHERE id = 'ad000000-0000-0000-0000-000000000001';
$$;

-- ============================================================
-- 1. Before it is proposed
-- ============================================================
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222'); -- Bob

SELECT lives_ok(
  $$ INSERT INTO public.places (id, name, address, category, location, source, created_by, is_public)
     VALUES ('ad000000-0000-0000-0000-000000000001', 'Chez Bob', '1 rue du Test, 75001 Paris',
             'autre', 'POINT(2.35 48.85)', 'custom', auth.uid(), false) $$,
  'save : anyone signed in saves a private address');
SELECT is(pg_temp.address(), '1 rue du Test, 75001 Paris', 'read : its owner reads it');
SELECT is(
  (SELECT count(*)::int FROM public.search_places('Chez Bob', 48.85, 2.35, 5000)),
  0, 'search : it is never found, even by its owner');

SELECT pg_temp.login('11111111-1111-1111-1111-111111111111'); -- Alice
SELECT is(pg_temp.address(), NULL, 'read : nobody else reads it while it is not proposed');

-- ============================================================
-- 2. Proposed to a group
-- ============================================================
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222'); -- Bob
SELECT lives_ok(
  $$ SELECT public.propose_step_option('e3333333-3333-3333-3333-333333333333', 'Chez Bob',
       'ad000000-0000-0000-0000-000000000001') $$,
  'share : its owner proposes it to a group');

SELECT pg_temp.login('11111111-1111-1111-1111-111111111111'); -- Alice
SELECT is(pg_temp.address(), '1 rue du Test, 75001 Paris', 'read : the group reads it');
SELECT is(
  (SELECT address FROM public.outing_map_places('c4444444-4444-4444-4444-444444444444')
   WHERE id = 'ad000000-0000-0000-0000-000000000001'),
  '1 rue du Test, 75001 Paris', 'read : it is on the map of the outing');
SELECT is(
  (SELECT is_public FROM public.outing_map_places('c4444444-4444-4444-4444-444444444444')
   WHERE id = 'ad000000-0000-0000-0000-000000000001'),
  false, 'read : the map says it is private');
UPDATE public.places SET address = 'ailleurs' WHERE id = 'ad000000-0000-0000-0000-000000000001';
DELETE FROM public.places WHERE id = 'ad000000-0000-0000-0000-000000000001';
SELECT is(pg_temp.address(), '1 rue du Test, 75001 Paris',
  'write : the group neither changes nor deletes it');

RESET role;
UPDATE public.outing_participants SET status = 'declined'
WHERE outing_id = 'c4444444-4444-4444-4444-444444444444'
  AND user_id = '33333333-3333-3333-3333-333333333333';
SELECT pg_temp.login('33333333-3333-3333-3333-333333333333'); -- Charlie
SELECT is(pg_temp.address(), NULL, 'read : whoever declined does not read it');

SELECT set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('role', 'anon', true);
SELECT is(pg_temp.address(), NULL, 'read : nor does anyone signed out');
SELECT cmp_ok((SELECT count(*)::int FROM public.places), '>', 0,
  'read : the public places are still open to everyone');
SELECT throws_ok(
  $$ SELECT * FROM public.outing_map_places('c4444444-4444-4444-4444-444444444444') $$,
  '42501', NULL, 'read : the map of an outing is closed to anyone signed out');
SELECT throws_ok(
  $$ SELECT public.is_place_shared_with_me('ad000000-0000-0000-0000-000000000001') $$,
  '42501', NULL, 'read : the check itself is closed to anyone signed out');

-- ============================================================
-- 3. Taken to another group by someone who is not its owner
-- ============================================================
RESET role;
DELETE FROM public.outing_step_options WHERE place_id = 'ad000000-0000-0000-0000-000000000001';
DELETE FROM public.outing_participants
WHERE outing_id = 'c2222222-2222-2222-2222-222222222222'
  AND user_id = '22222222-2222-2222-2222-222222222222';
INSERT INTO public.outing_participants (outing_id, user_id, status)
VALUES ('c2222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', 'accepted');
INSERT INTO public.outing_activities (outing_id, title, place_id, proposed_by)
VALUES ('c2222222-2222-2222-2222-222222222222', 'Chez Bob',
        'ad000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111');
SELECT pg_temp.login('33333333-3333-3333-3333-333333333333'); -- Charlie
SELECT is(pg_temp.address(), NULL, 'read : a group without its owner does not read it');

-- ============================================================
-- 4. Deleted
-- ============================================================
SELECT pg_temp.login('22222222-2222-2222-2222-222222222222'); -- Bob
SELECT lives_ok(
  $$ DELETE FROM public.places WHERE id = 'ad000000-0000-0000-0000-000000000001' $$,
  'delete : its owner deletes it, even where it is proposed');
RESET role;
SELECT is(
  (SELECT count(*)::int FROM public.outing_activities
   WHERE title = 'Chez Bob' AND place_id IS NULL),
  1, 'delete : the proposal stays, without its address');

INSERT INTO public.places (id, name, address, category, location, source, created_by, is_public)
VALUES
  ('ad000000-0000-0000-0000-000000000002', 'Chez Bob', '1 rue du Test', 'autre',
   'POINT(2.35 48.85)', 'custom', '22222222-2222-2222-2222-222222222222', false),
  ('ad000000-0000-0000-0000-000000000003', 'Bar public', '2 rue du Test', 'bar',
   'POINT(2.35 48.85)', 'custom', '22222222-2222-2222-2222-222222222222', true);
UPDATE public.places SET created_by = NULL
WHERE id IN ('ad000000-0000-0000-0000-000000000002', 'ad000000-0000-0000-0000-000000000003');
SELECT is(
  (SELECT count(*)::int FROM public.places WHERE id = 'ad000000-0000-0000-0000-000000000002'),
  0, 'account deleted : a private address goes with its owner');
SELECT is(
  (SELECT count(*)::int FROM public.places WHERE id = 'ad000000-0000-0000-0000-000000000003'),
  1, 'account deleted : a public place stays');

SELECT * FROM finish();
ROLLBACK;
