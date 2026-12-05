-- ============================================================
-- Migration: place_photos_quota_log_report_checks
-- Description: review fixes of 20261128104312_place_contributions.
--
--   1. Daily photo quota that survives deletions. A user could delete a photo
--      (row and files) and upload another one forever, as both quotas counted
--      only what still existed. Every registered photo is now written to the
--      append-only `place_photo_upload_log` (trigger on place_photos), which
--      clients can neither read nor change:
--      - add_place_photo counts the log (10 photos per rolling day);
--      - place_photo_uploads_last_day (bucket INSERT policy) counts the larger
--        of the files present and 2 files per logged photo.
--   2. report_place_photo:
--      - refuses a photo of a place the caller cannot see (P0002), as reads do
--        since 20261130225546;
--      - locks the photo row before counting, so simultaneous reports cannot
--        leave a photo visible after its third report.
-- Tests: supabase/tests/database/place_photos_quota_reports.test.sql
-- ============================================================

-- ------------------------------------------------------------
-- 1. Append-only upload log
-- ------------------------------------------------------------
CREATE TABLE public.place_photo_upload_log (
  photo_id    UUID NOT NULL,
  uploaded_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX place_photo_upload_log_user_idx
  ON public.place_photo_upload_log (uploaded_by, created_at DESC);

-- No policy and no grant: only SECURITY DEFINER functions use it.
ALTER TABLE public.place_photo_upload_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.place_photo_upload_log FROM PUBLIC, anon, authenticated;

INSERT INTO public.place_photo_upload_log (photo_id, uploaded_by, created_at)
SELECT id, uploaded_by, created_at
FROM public.place_photos
WHERE created_at > now() - INTERVAL '1 day';

CREATE FUNCTION public.log_place_photo_upload()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.place_photo_upload_log (photo_id, uploaded_by, created_at)
  VALUES (NEW.id, NEW.uploaded_by, NEW.created_at);
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_place_photo_upload() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER place_photos_log_upload
  AFTER INSERT ON public.place_photos
  FOR EACH ROW EXECUTE FUNCTION public.log_place_photo_upload();

-- ------------------------------------------------------------
-- 2. Quotas read the log
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.place_photo_uploads_last_day()
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT GREATEST(
    (SELECT count(*)::INTEGER FROM storage.objects o
     WHERE o.bucket_id = 'place-photos'
       AND o.owner_id = auth.uid()::TEXT
       AND o.created_at > now() - INTERVAL '1 day'),
    (SELECT 2 * count(*)::INTEGER FROM public.place_photo_upload_log l
     WHERE l.uploaded_by = auth.uid()
       AND l.created_at > now() - INTERVAL '1 day')
  );
$$;

CREATE OR REPLACE FUNCTION public.add_place_photo(
  p_place_id UUID,
  p_photo_id UUID,
  p_width INTEGER,
  p_height INTEGER
)
RETURNS public.place_photos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_path TEXT := p_place_id::TEXT || '/' || p_photo_id::TEXT || '.jpg';
  v_thumb TEXT := p_place_id::TEXT || '/' || p_photo_id::TEXT || '_thumb.jpg';
  v_row public.place_photos;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.is_place_visible(p_place_id) THEN
    RAISE EXCEPTION 'place not found' USING ERRCODE = 'P0002';
  END IF;
  IF (
    SELECT count(*) FROM storage.objects o
    WHERE o.bucket_id = 'place-photos' AND o.owner_id = v_user::TEXT AND o.name IN (v_path, v_thumb)
  ) <> 2 THEN
    RAISE EXCEPTION 'upload the photo and its thumbnail first' USING ERRCODE = '22023';
  END IF;
  IF (
    SELECT count(*) FROM public.place_photo_upload_log
    WHERE uploaded_by = v_user AND created_at > now() - INTERVAL '1 day'
  ) >= 10 THEN
    RAISE EXCEPTION 'daily photo quota reached' USING ERRCODE = '54000';
  END IF;
  IF (
    SELECT count(*) FROM public.place_photos WHERE place_id = p_place_id AND NOT is_hidden
  ) >= 20 THEN
    RAISE EXCEPTION 'this place already has the maximum number of photos' USING ERRCODE = '54000';
  END IF;

  INSERT INTO public.place_photos (id, place_id, uploaded_by, storage_path, thumbnail_path, width, height)
  VALUES (p_photo_id, p_place_id, v_user, v_path, v_thumb, p_width, p_height)
  RETURNING * INTO v_row;
  RETURN v_row;
END;
$$;

-- ------------------------------------------------------------
-- 3. Reports: visible places only, photo row locked
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.report_place_photo(p_photo_id UUID, p_reason TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_photo public.place_photos;
  v_count INTEGER;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_photo FROM public.place_photos WHERE id = p_photo_id FOR UPDATE;
  IF NOT FOUND OR v_photo.is_hidden OR NOT public.is_place_visible(v_photo.place_id) THEN
    RAISE EXCEPTION 'photo not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_photo.uploaded_by = v_user THEN
    RAISE EXCEPTION 'you cannot report your own photo' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.place_photo_reports (photo_id, reported_by, reason)
  VALUES (p_photo_id, v_user, p_reason)
  ON CONFLICT (photo_id, reported_by) DO NOTHING;

  SELECT count(*) INTO v_count FROM public.place_photo_reports WHERE photo_id = p_photo_id;
  UPDATE public.place_photos
  SET report_count = v_count, is_hidden = v_count >= 3
  WHERE id = p_photo_id;
  RETURN v_count >= 3;
END;
$$;
