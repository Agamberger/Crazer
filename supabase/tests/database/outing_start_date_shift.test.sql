-- ============================================================
-- pgTAP tests: steps follow the date of the outing (migration outing_steps_follow_start_date)
-- Run: npm run db:test. Outing of its own, created below for Alice 1111….
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;
SELECT plan(10);

INSERT INTO public.outings (id, title, created_by, status)
VALUES ('caaaaaaa-0000-4000-8000-000000000001', 'Sans date',
        '11111111-1111-1111-1111-111111111111', 'draft');
INSERT INTO public.planned_outings (outing_id, title, scheduled_for, duration_min, status, created_by)
SELECT 'caaaaaaa-0000-4000-8000-000000000001', t, s::timestamptz, 60, st::planned_outing_status,
       '11111111-1111-1111-1111-111111111111'
FROM (VALUES
  ('Resto', '2099-06-12T16:00Z', 'pending'),
  ('Bar', '2099-06-12T17:00Z', 'pending'),
  ('Annulée', '2099-06-12T10:00Z', 'cancelled'),
  ('Ciné', '2099-06-12T18:30Z', 'pending')
) AS v(t, s, st);

CREATE FUNCTION pg_temp.times() RETURNS TEXT LANGUAGE sql AS $$
  SELECT string_agg(title || ' ' || to_char(scheduled_for AT TIME ZONE 'UTC', 'DD HH24:MI'), ', '
    ORDER BY scheduled_for, title)
  FROM public.planned_outings
  WHERE outing_id = 'caaaaaaa-0000-4000-8000-000000000001' AND status <> 'cancelled';
$$;
CREATE FUNCTION pg_temp.set_date(p TIMESTAMPTZ) RETURNS VOID LANGUAGE sql AS $$
  UPDATE public.outings SET start_date = p WHERE id = 'caaaaaaa-0000-4000-8000-000000000001';
$$;

SELECT pg_temp.set_date('2099-06-13T16:00Z');
SELECT is(pg_temp.times(), 'Resto 13 16:00, Bar 13 17:00, Ciné 13 18:30',
  'a later day : the steps keep their order and their gaps');
SELECT is((SELECT count(*)::int FROM public.planned_outings
  WHERE outing_id = 'caaaaaaa-0000-4000-8000-000000000001'
    AND scheduled_for < '2099-06-13T16:00Z'), 0,
  'no step, even cancelled, is before the outing');

SELECT pg_temp.set_date('2099-06-13T16:30Z');
SELECT is(pg_temp.times(), 'Resto 13 16:30, Bar 13 17:30, Ciné 13 18:30',
  'a later hour : a step only moves when the previous one pushes it');

SELECT pg_temp.set_date('2099-06-13T14:00Z');
SELECT is(pg_temp.times(), 'Resto 13 16:30, Bar 13 17:30, Ciné 13 18:30',
  'an earlier hour : the steps stay');

SELECT pg_temp.set_date(NULL);
SELECT pg_temp.set_date('2099-06-12T10:00Z');
SELECT is(pg_temp.times(), 'Resto 12 10:00, Bar 12 11:00, Ciné 12 12:00',
  'changed for an earlier day : the programme follows');

-- Adding something the day before (planning of the day) is not moving the outing.
SELECT set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
INSERT INTO public.outing_activities (id, outing_id, title, proposed_by)
VALUES ('daaaaaaa-0000-4000-8000-000000000001', 'caaaaaaa-0000-4000-8000-000000000001', 'Apéro',
        '11111111-1111-1111-1111-111111111111');
SELECT public.place_outing_activity('daaaaaaa-0000-4000-8000-000000000001', '2099-06-11T10:00Z', 60);
SELECT is(pg_temp.times(), 'Apéro 11 10:00, Resto 12 10:00, Bar 12 11:00, Ciné 12 12:00',
  'a step added the day before : the others stay on their day');

-- What the group has lived keeps its time.
SELECT set_config('role', 'postgres', true);
CREATE FUNCTION pg_temp.live_times() RETURNS TEXT LANGUAGE sql AS $$
  SELECT string_agg(title || ' ' || round(extract(epoch FROM scheduled_for - now()) / 60), ', '
    ORDER BY id)
  FROM public.planned_outings WHERE outing_id = 'cbbbbbbb-0000-4000-8000-000000000001';
$$;
INSERT INTO public.outings (id, title, created_by, status, start_date)
VALUES ('cbbbbbbb-0000-4000-8000-000000000001', 'En cours', '11111111-1111-1111-1111-111111111111',
        'ongoing', now() - INTERVAL '3 hours');
INSERT INTO public.planned_outings
  (id, outing_id, title, scheduled_for, duration_min, started_at, finished_at, created_by)
VALUES
  ('cbbbbbbb-0000-4000-8000-00000000000a', 'cbbbbbbb-0000-4000-8000-000000000001', 'Resto',
   now() - INTERVAL '180 min', 60, now() - INTERVAL '180 min', now() - INTERVAL '90 min',
   '11111111-1111-1111-1111-111111111111'),
  ('cbbbbbbb-0000-4000-8000-00000000000b', 'cbbbbbbb-0000-4000-8000-000000000001', 'Bar',
   now() - INTERVAL '90 min', 60, now() - INTERVAL '90 min', NULL,
   '11111111-1111-1111-1111-111111111111'),
  ('cbbbbbbb-0000-4000-8000-00000000000c', 'cbbbbbbb-0000-4000-8000-000000000001', 'Ciné',
   now() + INTERVAL '30 min', 60, NULL, NULL, '11111111-1111-1111-1111-111111111111');
UPDATE public.outings SET start_date = now() - INTERVAL '2 hours'
WHERE id = 'cbbbbbbb-0000-4000-8000-000000000001';
SELECT is(pg_temp.live_times(), 'Resto -180, Bar -90, Ciné 30',
  'ongoing, a later hour : the lived steps stay');
UPDATE public.outings SET start_date = now() + INTERVAL '1 day'
WHERE id = 'cbbbbbbb-0000-4000-8000-000000000001';
SELECT is(pg_temp.live_times(), 'Resto -180, Bar -90, Ciné 1440',
  'ongoing, another day : only the steps to come follow');
SELECT lives_ok($$ SELECT public.apply_outing_planning('cbbbbbbb-0000-4000-8000-000000000001',
  jsonb_build_array(jsonb_build_object('id', 'cbbbbbbb-0000-4000-8000-00000000000b',
    'scheduled_for', now() - INTERVAL '90 min', 'duration_min', 45)), '[]'::jsonb) $$,
  'ongoing, another day : the planning can still be edited');
UPDATE public.outings SET status = 'planned', start_date = now() + INTERVAL '3 days'
WHERE id = 'cbbbbbbb-0000-4000-8000-000000000001';
SELECT is(pg_temp.live_times(), 'Resto -180, Bar 4320, Ciné 5850',
  'planned again for another day : the step in progress is to come again');

SELECT * FROM finish();
ROLLBACK;
