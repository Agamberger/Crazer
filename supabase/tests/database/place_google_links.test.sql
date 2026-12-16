-- ============================================================
-- pgTAP tests: place_google_links (Google place ID of OSM / Crazer places)
-- Run: npm run db:test  (supabase test db, local stack required)
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(12);

CREATE FUNCTION pg_temp.act_as(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::TEXT, true);
$$;

SELECT has_table('public', 'place_google_links', 'place_google_links exists');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.place_google_links'::regclass),
  'place_google_links: RLS is enabled'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.place_google_links', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.place_google_links', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.place_google_links', 'DELETE')
  AND NOT has_table_privilege('anon', 'public.place_google_links', 'SELECT'),
  'place_google_links: read-only for signed-in users, closed to anonymous visitors'
);
SELECT col_is_null('public', 'place_google_links', 'google_place_id',
  'place_google_links: the Google place ID is the only Google value (nullable for no_match)');

SET LOCAL ROLE authenticated;
SELECT pg_temp.act_as('11111111-1111-1111-1111-111111111111');

SELECT lives_ok(
  $$ SELECT public.link_google_place('osm', 'node/9990001', 'ChIJabcdefghijkLMNOP') $$,
  'link_google_place: a signed-in user links an OSM element to a Google place ID'
);
SELECT results_eq(
  $$ SELECT status, google_place_id FROM public.place_google_links
     WHERE source = 'osm' AND source_ref = 'node/9990001' $$,
  $$ VALUES ('matched'::TEXT, 'ChIJabcdefghijkLMNOP'::TEXT) $$,
  'place_google_links: the link is readable'
);
SELECT lives_ok(
  $$ SELECT public.link_google_place('crazer', 'b1111111-1111-1111-1111-111111111111', NULL) $$,
  'link_google_place: a NULL Google place ID stores no_match'
);
SELECT throws_ok(
  $$ SELECT public.link_google_place('osm', 'node/1', 'bad id!') $$,
  '22023', 'invalid Google place id',
  'link_google_place: an invalid Google place ID is refused'
);
SELECT throws_ok(
  $$ SELECT public.link_google_place('osm', 'not an element', 'ChIJabcdefghijkLMNOP') $$,
  '23514', NULL,
  'link_google_place: a reference that is not an OSM element is refused'
);
SELECT throws_ok(
  $$ SELECT public.link_google_place('google', 'x', NULL) $$,
  '22023', 'invalid place reference',
  'link_google_place: an unknown source is refused'
);

SELECT public.link_google_place('osm', 'node/9990001', 'ChIJzzzzzzzzzzzzzzzz');
SELECT is(
  (SELECT google_place_id FROM public.place_google_links
   WHERE source = 'osm' AND source_ref = 'node/9990001'),
  'ChIJabcdefghijkLMNOP',
  'link_google_place: a link checked less than an hour ago is kept'
);

SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);
SELECT throws_ok(
  $$ SELECT public.link_google_place('osm', 'node/2', NULL) $$,
  '42501', 'not signed in',
  'link_google_place: refused without a user'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
