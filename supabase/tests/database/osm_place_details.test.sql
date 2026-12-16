-- ============================================================
-- pgTAP tests: osm_place_details (shared cache of OpenStreetMap tags)
-- Run: npm run db:test  (supabase test db, local stack required)
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(14);

CREATE FUNCTION pg_temp.act_as(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::TEXT, true);
$$;

-- ── Structure and RLS ───────────────────────────────────────────────────────
SELECT has_table('public', 'osm_place_details', 'osm_place_details exists');

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.osm_place_details'::regclass),
  'osm_place_details: RLS is enabled'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.osm_place_details', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.osm_place_details', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.osm_place_details', 'DELETE'),
  'osm_place_details: signed-in users cannot write the table directly'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.osm_place_details', 'SELECT')
  AND NOT has_function_privilege('anon',
    'public.upsert_osm_place_details(text, bigint, jsonb, text)', 'EXECUTE'),
  'osm_place_details: anonymous visitors can neither read nor write'
);

-- ── Writing through the RPC ─────────────────────────────────────────────────
SET LOCAL ROLE authenticated;
SELECT pg_temp.act_as('11111111-1111-1111-1111-111111111111');

SELECT lives_ok(
  $$ SELECT public.upsert_osm_place_details('node', 999000001,
       '{"name":"Test bar","opening_hours":"Sa 16:00-22:00","outdoor_seating":"yes"}',
       'Toulouse') $$,
  'upsert_osm_place_details: a signed-in user stores the useful tags'
);

SELECT is(
  (SELECT tags ->> 'opening_hours' FROM public.osm_place_details
   WHERE osm_type = 'node' AND osm_id = 999000001),
  'Sa 16:00-22:00',
  'osm_place_details: any signed-in user reads the stored tags'
);

SELECT throws_ok(
  $$ SELECT public.upsert_osm_place_details('node', 999000002,
       '{"name":"X","ref:FR:SIRET":"89104045300013"}') $$,
  '22023', 'tag ref:FR:SIRET is not stored',
  'upsert_osm_place_details: a tag the app does not show is refused'
);

SELECT throws_ok(
  $$ SELECT public.upsert_osm_place_details('node', 999000002, '{"name":42}') $$,
  '22023', 'tag name must be a text of 1 to 255 characters',
  'upsert_osm_place_details: a non-text value is refused'
);

SELECT throws_ok(
  $$ SELECT public.upsert_osm_place_details('area', 999000002, '{}') $$,
  '22023', 'invalid OSM element',
  'upsert_osm_place_details: an unknown element type is refused'
);

SELECT throws_ok(
  $$ SELECT public.upsert_osm_place_details('node', 999000002, '["name"]') $$,
  '22023', 'tags must be an object',
  'upsert_osm_place_details: tags must be a JSON object'
);

-- A fresh row is not rewritten (no churn, no instant vandalism of a fresh row)
SELECT public.upsert_osm_place_details('node', 999000001, '{"name":"Changed"}');
SELECT is(
  (SELECT tags ->> 'name' FROM public.osm_place_details
   WHERE osm_type = 'node' AND osm_id = 999000001),
  'Test bar',
  'upsert_osm_place_details: a row stored less than an hour ago is kept'
);

RESET ROLE;
UPDATE public.osm_place_details SET fetched_at = now() - INTERVAL '31 days'
WHERE osm_type = 'node' AND osm_id = 999000001;
SET LOCAL ROLE authenticated;
SELECT pg_temp.act_as('22222222-2222-2222-2222-222222222222');

SELECT public.upsert_osm_place_details('node', 999000001, '{"name":"Refreshed"}', '  ');
SELECT results_eq(
  $$ SELECT tags ->> 'name', city, fetched_at > now() - INTERVAL '1 minute'
     FROM public.osm_place_details WHERE osm_type = 'node' AND osm_id = 999000001 $$,
  $$ VALUES ('Refreshed'::TEXT, NULL::TEXT, true) $$,
  'upsert_osm_place_details: a stale row is refreshed (blank city stored as NULL)'
);

-- ── Signed-out callers ──────────────────────────────────────────────────────
SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);
SELECT throws_ok(
  $$ SELECT public.upsert_osm_place_details('node', 999000003, '{"name":"X"}') $$,
  '42501', 'not signed in',
  'upsert_osm_place_details: refused without a user'
);
RESET ROLE;

-- ── Separation from Crazer contributions ────────────────────────────────────
SELECT is_empty(
  $$ SELECT 1 FROM information_schema.table_constraints tc
     JOIN information_schema.constraint_column_usage ccu
       ON ccu.constraint_name = tc.constraint_name
     WHERE tc.table_name = 'osm_place_details' AND tc.constraint_type = 'FOREIGN KEY' $$,
  'osm_place_details: no link to Crazer tables (ODbL data kept apart)'
);

SELECT * FROM finish();
ROLLBACK;
