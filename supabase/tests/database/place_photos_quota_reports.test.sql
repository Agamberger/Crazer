-- ============================================================
-- pgTAP tests: photo quota that survives deletions, reports limited to visible places
-- Run: npm run db:test (local stack required)
-- Migration: 20261205101854_place_photos_quota_log_report_checks.sql
-- Seeds: alice 1111…, bob 2222…, charlie 3333…; place b1111… (Crazer, public)
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(5);

CREATE FUNCTION pg_temp.act_as(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::TEXT, true);
$$;

CREATE FUNCTION pg_temp.fake_upload(p_place UUID, p_photo UUID, p_owner UUID) RETURNS VOID
LANGUAGE sql AS $$
  INSERT INTO storage.objects (bucket_id, name, owner_id)
  VALUES
    ('place-photos', p_place || '/' || p_photo || '.jpg', p_owner::TEXT),
    ('place-photos', p_place || '/' || p_photo || '_thumb.jpg', p_owner::TEXT);
$$;

-- ── Daily quota: deleting a photo does not give the upload back ─────────────
-- Bob adds then deletes 10 photos (row and files), as a script would.
-- Storage API deletions are simulated with a direct delete, allowed for this transaction.
SELECT set_config('storage.allow_delete_query', 'true', true);
SELECT pg_temp.act_as('22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  v_photo UUID;
BEGIN
  FOR i IN 1..10 LOOP
    v_photo := gen_random_uuid();
    PERFORM pg_temp.fake_upload('b1111111-1111-1111-1111-111111111111', v_photo,
      '22222222-2222-2222-2222-222222222222');
    PERFORM public.add_place_photo('b1111111-1111-1111-1111-111111111111', v_photo, 10, 10);
    PERFORM public.delete_place_photo(v_photo);
    DELETE FROM storage.objects
    WHERE bucket_id = 'place-photos'
      AND name LIKE 'b1111111-1111-1111-1111-111111111111/' || v_photo || '%';
  END LOOP;
END;
$$;

SELECT pg_temp.fake_upload('b1111111-1111-1111-1111-111111111111',
  '0b0b0b0b-0000-4000-8000-000000000001', '22222222-2222-2222-2222-222222222222');
SELECT throws_ok(
  $$ SELECT public.add_place_photo('b1111111-1111-1111-1111-111111111111',
       '0b0b0b0b-0000-4000-8000-000000000001', 10, 10) $$,
  '54000', 'daily photo quota reached',
  'add_place_photo : deleted photos still count in the daily quota'
);
SELECT ok(
  public.place_photo_uploads_last_day() >= 20,
  'place_photo_uploads_last_day : deleted photos still count for the bucket quota'
);

-- ── Reports: only on a place the reporter can see ───────────────────────────
INSERT INTO public.places (id, name, location, category, created_by, is_public)
VALUES ('b8888888-8888-8888-8888-888888888888', 'Chez Alice (privé)',
        ST_MakePoint(1.44, 43.6)::geography, 'resto', '11111111-1111-1111-1111-111111111111', false);
INSERT INTO public.place_photos (id, place_id, uploaded_by, storage_path, thumbnail_path, width, height)
VALUES ('0b0b0b0b-0000-4000-8000-000000000002', 'b8888888-8888-8888-8888-888888888888',
        '11111111-1111-1111-1111-111111111111',
        'b8888888-8888-8888-8888-888888888888/0b0b0b0b-0000-4000-8000-000000000002.jpg',
        'b8888888-8888-8888-8888-888888888888/0b0b0b0b-0000-4000-8000-000000000002_thumb.jpg',
        10, 10);

SET LOCAL ROLE authenticated;
SELECT pg_temp.act_as('22222222-2222-2222-2222-222222222222');
SELECT throws_ok(
  $$ SELECT public.report_place_photo('0b0b0b0b-0000-4000-8000-000000000002', 'spam') $$,
  'P0002', 'photo not found',
  'report_place_photo : refused on a private place the reporter cannot see'
);
RESET ROLE;
SELECT is(
  (SELECT count(*)::INT FROM public.place_photo_reports
   WHERE photo_id = '0b0b0b0b-0000-4000-8000-000000000002'),
  0,
  'report_place_photo : no report stored on a private place'
);

-- The upload log is never readable by clients.
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$ SELECT * FROM public.place_photo_upload_log $$,
  '42501',
  NULL,
  'place_photo_upload_log : not readable by users'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
