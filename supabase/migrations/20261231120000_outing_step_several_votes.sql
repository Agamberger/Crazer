-- ============================================================
-- Migration: outing_step_several_votes
-- Description: an attendee can want SEVERAL options of a step (« Ramen » and « Pizza »).
-- Once the group is split, a person still goes to one place only: `is_group` marks the choice
-- that is their group. The other choices are kept, and found back when the step is reopened.
-- Tests : supabase/tests/database/outing_step_choices.test.sql
-- ============================================================

ALTER TABLE public.outing_step_votes
  DROP CONSTRAINT outing_step_votes_pkey,
  ADD CONSTRAINT outing_step_votes_pkey PRIMARY KEY (option_id, user_id),
  ADD COLUMN is_group BOOLEAN NOT NULL DEFAULT false;

-- The primary key now begins with `option_id`.
DROP INDEX public.outing_step_votes_option_id_idx;
CREATE INDEX outing_step_votes_step_user_idx ON public.outing_step_votes (step_id, user_id);
CREATE UNIQUE INDEX outing_step_votes_one_group_per_person
  ON public.outing_step_votes (step_id, user_id) WHERE is_group;

COMMENT ON COLUMN public.outing_step_votes.is_group IS
  'The option its author goes to once the group is split (one per person and per step).';

-- Until now the only choice of a person was their group.
UPDATE public.outing_step_votes v SET is_group = true
FROM public.planned_outings s
WHERE s.id = v.step_id AND s.choice_status = 'split';

-- ============================================================
-- Internal: the caller wants an option; once the group is split, it becomes their group
-- ============================================================
CREATE FUNCTION public.save_step_vote(p_step public.planned_outings, p_option_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.outing_step_votes (step_id, user_id, option_id, outing_id)
  VALUES (p_step.id, auth.uid(), p_option_id, p_step.outing_id)
  ON CONFLICT (option_id, user_id) DO NOTHING;

  IF p_step.choice_status = 'split' THEN
    UPDATE public.outing_step_votes SET is_group = false
    WHERE step_id = p_step.id AND user_id = auth.uid() AND is_group AND option_id <> p_option_id;
    UPDATE public.outing_step_votes SET is_group = true
    WHERE option_id = p_option_id AND user_id = auth.uid() AND NOT is_group;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_step_vote(public.planned_outings, UUID)
FROM PUBLIC, anon, authenticated;

-- ============================================================
-- propose_step_option : adds an option and chooses it, besides the caller's other choices. An
-- option with the same title and the same place is chosen instead of being added twice (a title
-- without a place matches any).
-- ============================================================
CREATE OR REPLACE FUNCTION public.propose_step_option(
  p_step_id UUID,
  p_title TEXT,
  p_place_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step public.planned_outings%ROWTYPE;
  v_option_id UUID;
BEGIN
  v_step := public.lock_outing_step(p_step_id, false);

  -- A step that already has its place is reopened by those who can edit it.
  IF (v_step.choice_status IS NULL AND v_step.place_id IS NOT NULL
      OR v_step.choice_status = 'decided')
    AND v_step.created_by <> auth.uid()
    AND NOT public.is_outing_organizer(v_step.outing_id, auth.uid())
  THEN
    RAISE EXCEPTION 'this step is already decided' USING ERRCODE = '42501';
  END IF;

  -- The place the step had becomes its first option.
  IF v_step.choice_status IS NULL AND v_step.place_id IS NOT NULL THEN
    INSERT INTO public.outing_step_options (step_id, outing_id, title, place_id, proposed_by)
    VALUES (v_step.id, v_step.outing_id, left(btrim(v_step.title), 120), v_step.place_id,
            v_step.created_by);
  END IF;

  -- The step is locked: nobody adds the same option between this read and the insert.
  SELECT id INTO v_option_id FROM public.outing_step_options
  WHERE step_id = v_step.id AND lower(btrim(title)) = lower(btrim(p_title))
    AND (p_place_id IS NULL OR place_id = p_place_id)
  ORDER BY place_id IS NOT NULL, created_at, id
  LIMIT 1;

  IF v_option_id IS NULL THEN
    INSERT INTO public.outing_step_options (step_id, outing_id, title, place_id, proposed_by)
    VALUES (v_step.id, v_step.outing_id, btrim(p_title), p_place_id, auth.uid())
    RETURNING id INTO v_option_id;
  END IF;

  PERFORM public.save_step_vote(v_step, v_option_id);

  -- A split group stays split: the new option is one more group.
  IF v_step.choice_status IS DISTINCT FROM 'split' THEN
    UPDATE public.planned_outings
    SET choice_status = 'open', decided_option_id = NULL, place_id = NULL,
      title = COALESCE(question_title, title), question_title = NULL
    WHERE id = v_step.id;
  END IF;

  RETURN v_option_id;
END;
$$;

-- ============================================================
-- choose_step_option : one of my choices for the step (p_chosen = false withdraws it)
-- ============================================================
CREATE OR REPLACE FUNCTION public.choose_step_option(p_option_id UUID, p_chosen BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step_id UUID;
  v_step public.planned_outings%ROWTYPE;
BEGIN
  SELECT step_id INTO v_step_id FROM public.outing_step_options WHERE id = p_option_id;
  v_step := public.lock_outing_step(v_step_id, false);
  IF v_step.choice_status = 'decided' THEN
    RAISE EXCEPTION 'this step is already decided' USING ERRCODE = '22023';
  END IF;

  IF p_chosen THEN
    PERFORM public.save_step_vote(v_step, p_option_id);
  ELSE
    DELETE FROM public.outing_step_votes
    WHERE option_id = p_option_id AND user_id = auth.uid();
  END IF;
END;
$$;

-- ============================================================
-- decide_outing_step : everybody at p_option_id, or one group per chosen option when NULL. Each
-- person then goes to the most wanted of their choices (the first proposed when level).
-- ============================================================
CREATE OR REPLACE FUNCTION public.decide_outing_step(p_step_id UUID, p_option_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step public.planned_outings%ROWTYPE;
  v_option public.outing_step_options%ROWTYPE;
  v_groups INTEGER;
BEGIN
  v_step := public.lock_outing_step(p_step_id, true);

  IF p_option_id IS NOT NULL THEN
    SELECT * INTO v_option FROM public.outing_step_options
    WHERE id = p_option_id AND step_id = v_step.id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'this option is not one of the step' USING ERRCODE = '22023';
    END IF;
    UPDATE public.outing_step_votes SET is_group = false WHERE step_id = v_step.id AND is_group;
    UPDATE public.planned_outings
    SET choice_status = 'decided', decided_option_id = p_option_id,
      place_id = v_option.place_id, title = v_option.title,
      question_title = COALESCE(question_title, title)
    WHERE id = v_step.id;
    RETURN;
  END IF;

  -- Already split: the groups people joined since are kept.
  IF v_step.choice_status = 'split' THEN
    RETURN;
  END IF;

  WITH attending_votes AS (
    SELECT v.option_id, v.user_id, count(*) OVER (PARTITION BY v.option_id) AS voters
    FROM public.outing_step_votes v
    WHERE v.step_id = v_step.id AND EXISTS (
      SELECT 1 FROM public.outings o
      WHERE o.id = v_step.outing_id AND o.created_by = v.user_id
      UNION ALL
      SELECT 1 FROM public.outing_participants p
      WHERE p.outing_id = v_step.outing_id AND p.user_id = v.user_id
        AND p.status IN ('accepted', 'maybe')
    )
  ), favourites AS (
    SELECT DISTINCT ON (a.user_id) a.user_id, a.option_id
    FROM attending_votes a
    JOIN public.outing_step_options o ON o.id = a.option_id
    ORDER BY a.user_id, a.voters DESC, o.created_at, o.id
  ), grouped AS (
    UPDATE public.outing_step_votes v SET is_group = true
    FROM favourites f
    WHERE v.option_id = f.option_id AND v.user_id = f.user_id
    RETURNING v.option_id
  )
  SELECT count(DISTINCT option_id) INTO v_groups FROM grouped;

  IF v_groups < 2 THEN
    RAISE EXCEPTION 'splitting needs two chosen options' USING ERRCODE = '22023';
  END IF;
  UPDATE public.planned_outings
  SET choice_status = 'split', decided_option_id = NULL, place_id = NULL,
    title = COALESCE(question_title, title), question_title = NULL
  WHERE id = v_step.id;
END;
$$;

-- ============================================================
-- reopen_outing_step : back to the question, with its options and all the choices
-- ============================================================
CREATE OR REPLACE FUNCTION public.reopen_outing_step(p_step_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step public.planned_outings%ROWTYPE;
BEGIN
  v_step := public.lock_outing_step(p_step_id, true);
  IF v_step.choice_status IS NULL THEN
    RAISE EXCEPTION 'this step has no options' USING ERRCODE = '22023';
  END IF;
  UPDATE public.outing_step_votes SET is_group = false WHERE step_id = v_step.id AND is_group;
  UPDATE public.planned_outings
  SET choice_status = 'open', decided_option_id = NULL, place_id = NULL,
    title = COALESCE(question_title, title), question_title = NULL
  WHERE id = v_step.id;
END;
$$;
