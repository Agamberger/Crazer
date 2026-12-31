-- ============================================================
-- pgTAP tests: groups of friends (migration friend_groups)
-- Run: npm run db:test. Alice 1111… is a friend of Bob 2222… and Charlie 3333….
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;
SELECT plan(21);

CREATE FUNCTION pg_temp.login(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  SELECT set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.alice() RETURNS UUID LANGUAGE sql IMMUTABLE AS
  $$ SELECT '11111111-1111-1111-1111-111111111111'::uuid $$;
CREATE FUNCTION pg_temp.bob() RETURNS UUID LANGUAGE sql IMMUTABLE AS
  $$ SELECT '22222222-2222-2222-2222-222222222222'::uuid $$;
CREATE FUNCTION pg_temp.charlie() RETURNS UUID LANGUAGE sql IMMUTABLE AS
  $$ SELECT '33333333-3333-3333-3333-333333333333'::uuid $$;

-- Known state, whatever the local data; everything is rolled back.
DELETE FROM public.friend_groups;
DELETE FROM public.friendships
WHERE user_id IN (pg_temp.alice(), pg_temp.bob(), pg_temp.charlie())
  AND friend_id IN (pg_temp.alice(), pg_temp.bob(), pg_temp.charlie());
INSERT INTO public.friendships (user_id, friend_id, status) VALUES
  (pg_temp.alice(), pg_temp.bob(), 'accepted'),
  (pg_temp.charlie(), pg_temp.alice(), 'accepted'),
  (pg_temp.bob(), pg_temp.charlie(), 'pending');

SELECT is(has_table_privilege('anon', 'public.friend_groups', 'SELECT'), false, 'anon : no group');
SELECT is(has_function_privilege('anon', 'public.create_friend_group(text, uuid[])', 'EXECUTE'),
  false, 'anon : cannot create');

SELECT pg_temp.login(pg_temp.alice());
SELECT lives_ok($$ SELECT public.create_friend_group('  Les colocs ',
  ARRAY[pg_temp.bob(), pg_temp.charlie(), pg_temp.bob()]) $$, 'create : with accepted friends');
SELECT is((SELECT name FROM public.friend_groups), 'Les colocs', 'create : trimmed name');
SELECT is((SELECT count(*)::int FROM public.friend_group_members), 2, 'create : each member once');
SELECT throws_ok($$ SELECT public.create_friend_group(' ', ARRAY[pg_temp.bob(), pg_temp.charlie()]) $$,
  '23514', NULL, 'create : a name is needed');
SELECT throws_ok($$ SELECT public.create_friend_group(repeat('a', 31),
  ARRAY[pg_temp.bob(), pg_temp.charlie()]) $$, '23514', NULL, 'create : 30 characters at most');
SELECT throws_ok($$ SELECT public.create_friend_group('Seul', ARRAY[pg_temp.bob(), pg_temp.bob()]) $$,
  '22023', NULL, 'create : two members at least');
SELECT throws_ok($$ SELECT public.create_friend_group('Moi', ARRAY[pg_temp.bob(), pg_temp.alice()]) $$,
  '42501', NULL, 'create : not oneself');
SELECT throws_ok($$ INSERT INTO public.friend_groups (owner_id, name)
  VALUES (pg_temp.alice(), 'Direct') $$, '42501', NULL, 'write : no direct creation');
SELECT throws_ok($$ INSERT INTO public.friend_group_members (group_id, user_id)
  SELECT id, pg_temp.alice() FROM public.friend_groups $$, '42501', NULL,
  'write : no direct member');
SELECT lives_ok($$ UPDATE public.friend_groups SET name = 'La coloc' $$, 'rename : by the owner');
SELECT throws_ok($$ UPDATE public.friend_groups SET owner_id = pg_temp.bob() $$, '42501', NULL,
  'write : a group is never given');

SELECT pg_temp.login(pg_temp.bob());
SELECT is((SELECT count(*)::int FROM public.friend_groups)
  + (SELECT count(*)::int FROM public.friend_group_members), 0, 'read : private, even for a member');
UPDATE public.friend_groups SET name = 'Piraté';
DELETE FROM public.friend_groups;
SELECT throws_ok($$ SELECT public.create_friend_group('En attente',
  ARRAY[pg_temp.alice(), pg_temp.charlie()]) $$, '42501', NULL, 'create : not a pending friend');

SELECT pg_temp.login(pg_temp.alice());
SELECT is((SELECT name FROM public.friend_groups), 'La coloc', 'write : only by the owner');

DELETE FROM public.friendships WHERE friend_id = pg_temp.bob();
SELECT is((SELECT array_agg(user_id) FROM public.friend_group_members), ARRAY[pg_temp.charlie()],
  'upkeep : a former friend leaves the group');
SELECT pg_temp.login(pg_temp.charlie());
DELETE FROM public.friendships WHERE user_id = pg_temp.charlie();
SELECT pg_temp.login(pg_temp.alice());
SELECT is((SELECT count(*)::int FROM public.friend_groups), 0, 'upkeep : an empty group disappears');

RESET role;
INSERT INTO public.friendships (user_id, friend_id, status) VALUES
  (pg_temp.alice(), pg_temp.bob(), 'accepted'), (pg_temp.charlie(), pg_temp.alice(), 'accepted');
SELECT pg_temp.login(pg_temp.alice());
SELECT public.create_friend_group('Foot', ARRAY[pg_temp.bob(), pg_temp.charlie()]);
SELECT lives_ok($$ DELETE FROM public.friend_groups $$, 'delete : by the owner');
SELECT is((SELECT count(*)::int FROM public.friendships
  WHERE pg_temp.alice() IN (user_id, friend_id) AND status = 'accepted'
    AND (user_id IN (pg_temp.bob(), pg_temp.charlie())
      OR friend_id IN (pg_temp.bob(), pg_temp.charlie()))), 2,
  'delete : the friends stay friends');

SELECT count(public.create_friend_group('Groupe ' || n, ARRAY[pg_temp.bob(), pg_temp.charlie()]))
FROM generate_series(1, 30) AS n;
SELECT throws_ok($$ SELECT public.create_friend_group('De trop',
  ARRAY[pg_temp.bob(), pg_temp.charlie()]) $$, '54000', NULL, 'create : 30 groups at most');

SELECT * FROM finish();
ROLLBACK;
