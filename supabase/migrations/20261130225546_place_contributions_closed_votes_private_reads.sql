-- ============================================================
-- Migration: place_contributions_closed_votes_private_reads
-- Description: review fixes of 20261128104312_place_contributions.
--
--   1. vote_place_hours refuses a vote on a confirmed or rejected proposal
--      (55000). A late vote could reopen or flip a final proposal, bring older
--      hours back (each vote bumped updated_at, and the latest confirmed one
--      wins), or break the « one pending proposal per user » index.
--   2. Contributions of a private place (is_public = false) are readable only
--      by who can see the place (public.is_place_visible): place_photos,
--      place_hours_proposals, place_reviews and the photo files in Storage.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Votes only on a pending proposal
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.vote_place_hours(p_proposal_id UUID, p_is_correct BOOLEAN)
RETURNS public.place_hours_proposals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_yes INTEGER;
  v_no INTEGER;
  v_row public.place_hours_proposals;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF p_is_correct IS NULL THEN
    RAISE EXCEPTION 'vote required' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_row FROM public.place_hours_proposals WHERE id = p_proposal_id FOR UPDATE;
  IF NOT FOUND OR NOT public.is_place_visible(v_row.place_id) THEN
    RAISE EXCEPTION 'proposal not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_row.status <> 'pending' THEN
    RAISE EXCEPTION 'proposal is closed' USING ERRCODE = '55000';
  END IF;
  IF v_row.proposed_by = v_user THEN
    RAISE EXCEPTION 'you cannot vote on your own proposal' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.place_hours_votes (proposal_id, voter_id, is_correct)
  VALUES (p_proposal_id, v_user, p_is_correct)
  ON CONFLICT (proposal_id, voter_id) DO UPDATE SET is_correct = EXCLUDED.is_correct;

  SELECT count(*) FILTER (WHERE is_correct), count(*) FILTER (WHERE NOT is_correct)
  INTO v_yes, v_no
  FROM public.place_hours_votes WHERE proposal_id = p_proposal_id;

  UPDATE public.place_hours_proposals
  SET yes_count = v_yes,
      no_count = v_no,
      status = CASE
        WHEN v_yes >= 2 AND v_yes > v_no THEN 'confirmed'::public.place_hours_status
        WHEN v_no >= 2 AND v_no > v_yes THEN 'rejected'::public.place_hours_status
        ELSE 'pending'::public.place_hours_status
      END
  WHERE id = p_proposal_id
  RETURNING * INTO v_row;
  RETURN v_row;
END;
$$;

-- ------------------------------------------------------------
-- 2. Reads limited to visible places
-- ------------------------------------------------------------
DROP POLICY "place_photos: visible photos and own uploads are readable" ON public.place_photos;
CREATE POLICY "place_photos: visible photos and own uploads are readable"
  ON public.place_photos FOR SELECT
  TO authenticated
  USING (
    public.is_place_visible(place_id)
    AND (NOT is_hidden OR uploaded_by = (SELECT auth.uid()))
  );

DROP POLICY "place_hours_proposals: readable by authenticated users" ON public.place_hours_proposals;
CREATE POLICY "place_hours_proposals: readable on a visible place"
  ON public.place_hours_proposals FOR SELECT
  TO authenticated
  USING (public.is_place_visible(place_id));

DROP POLICY "place_reviews: readable by authenticated users" ON public.place_reviews;
CREATE POLICY "place_reviews: readable on a visible place"
  ON public.place_reviews FOR SELECT
  TO authenticated
  USING (public.is_place_visible(place_id));

DROP POLICY "place-photos: read visible photos and own uploads" ON storage.objects;
CREATE POLICY "place-photos: read visible photos and own uploads"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'place-photos'
    AND (
      owner_id = auth.uid()::TEXT
      OR EXISTS (
        SELECT 1 FROM public.place_photos ph
        WHERE NOT ph.is_hidden
          AND (ph.storage_path = storage.objects.name OR ph.thumbnail_path = storage.objects.name)
          AND public.is_place_visible(ph.place_id)
      )
    )
  );
