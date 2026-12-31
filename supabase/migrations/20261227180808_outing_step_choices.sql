-- ============================================================
-- Migration: outing_step_choices
-- Description: a step of an outing can be a QUESTION (« On mange où ? ») with several
-- options. Each attendee chooses one option; the organizer decides (everybody at the same
-- option) or splits the group (everybody at the option they chose).
--   planned_outings.choice_status : NULL (no question), open, decided, split
--   planned_outings.decided_option_id : the option kept when `decided`
--   planned_outings.question_title : the step's own name while `decided` (its `title` is then
--     the option's, so that every screen shows where the group goes)
--   outing_step_options : the options of a step
--   outing_step_votes : one choice per attendee and per step
-- Clients only read these tables; every write goes through the RPCs below.
-- While a step is open or split, its `place_id` is NULL (no single place).
-- Tests : supabase/tests/database/outing_step_choices.test.sql
-- ============================================================

ALTER TABLE public.planned_outings
  ADD COLUMN choice_status TEXT,
  ADD COLUMN decided_option_id UUID,
  ADD COLUMN question_title TEXT,
  ADD CONSTRAINT planned_outings_choice_status_check
    CHECK (choice_status IN ('open', 'decided', 'split')),
  ADD CONSTRAINT planned_outings_id_outing_unique UNIQUE (id, outing_id);

CREATE TABLE public.outing_step_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  step_id UUID NOT NULL,
  outing_id UUID NOT NULL,
  title TEXT NOT NULL,
  place_id UUID REFERENCES public.places(id) ON DELETE SET NULL,
  -- Kept when the account of its author is deleted: the group may have chosen it.
  proposed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT outing_step_options_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  CONSTRAINT outing_step_options_id_step_unique UNIQUE (id, step_id),
  CONSTRAINT outing_step_options_step_fk FOREIGN KEY (step_id, outing_id)
    REFERENCES public.planned_outings(id, outing_id) ON DELETE CASCADE
);
CREATE INDEX outing_step_options_step_id_idx ON public.outing_step_options (step_id);
CREATE INDEX outing_step_options_outing_id_idx ON public.outing_step_options (outing_id);
CREATE INDEX outing_step_options_place_id_idx ON public.outing_step_options (place_id);
CREATE INDEX outing_step_options_proposed_by_idx ON public.outing_step_options (proposed_by);

ALTER TABLE public.planned_outings
  ADD CONSTRAINT planned_outings_decided_option_fk FOREIGN KEY (decided_option_id, id)
    REFERENCES public.outing_step_options(id, step_id) ON DELETE SET NULL (decided_option_id);

CREATE TABLE public.outing_step_votes (
  step_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  option_id UUID NOT NULL,
  outing_id UUID NOT NULL REFERENCES public.outings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (step_id, user_id),
  CONSTRAINT outing_step_votes_option_fk FOREIGN KEY (option_id, step_id)
    REFERENCES public.outing_step_options(id, step_id) ON DELETE CASCADE
);
CREATE INDEX outing_step_votes_outing_id_idx ON public.outing_step_votes (outing_id);
CREATE INDEX outing_step_votes_option_id_idx ON public.outing_step_votes (option_id);
CREATE INDEX outing_step_votes_user_id_idx ON public.outing_step_votes (user_id);

ALTER TABLE public.outing_step_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outing_step_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Membres peuvent lire les options d'une étape" ON public.outing_step_options
  FOR SELECT TO authenticated USING (public.is_outing_member(outing_id));
CREATE POLICY "Membres peuvent lire les choix d'une étape" ON public.outing_step_votes
  FOR SELECT TO authenticated USING (public.is_outing_member(outing_id));

REVOKE ALL ON public.outing_step_options, public.outing_step_votes FROM anon, authenticated;
GRANT SELECT ON public.outing_step_options, public.outing_step_votes TO authenticated;

-- Realtime : a removed choice must reach the subscribers, which filter on outing_id.
ALTER TABLE public.outing_step_votes REPLICA IDENTITY FULL;
ALTER TABLE public.outing_step_options REPLICA IDENTITY FULL;
-- `outings` : the date chosen by the organizer reaches the page the others have open.
ALTER PUBLICATION supabase_realtime
  ADD TABLE public.outing_step_options, public.outing_step_votes, public.outings;

-- ============================================================
-- Internal: locks and returns the step, for an attendee of its outing
-- ============================================================
CREATE FUNCTION public.lock_outing_step(p_step_id UUID, p_organizer_only BOOLEAN)
RETURNS public.planned_outings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_step public.planned_outings%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_step FROM public.planned_outings WHERE id = p_step_id FOR UPDATE;
  -- Same answer for a missing step and for a step of someone else's outing.
  IF NOT FOUND OR NOT public.is_outing_attendee(v_step.outing_id) THEN
    RAISE EXCEPTION 'step not found' USING ERRCODE = '42501';
  END IF;
  IF p_organizer_only AND NOT public.is_outing_organizer(v_step.outing_id, auth.uid()) THEN
    RAISE EXCEPTION 'only the organizer can decide' USING ERRCODE = '42501';
  END IF;
  RETURN v_step;
END;
$$;

-- ============================================================
-- propose_step_option : adds an option and chooses it. An option with the same title and the
-- same place is chosen instead of being added twice (a title without a place matches any).
-- ============================================================
CREATE FUNCTION public.propose_step_option(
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

  INSERT INTO public.outing_step_votes (step_id, user_id, option_id, outing_id)
  VALUES (v_step.id, auth.uid(), v_option_id, v_step.outing_id)
  ON CONFLICT (step_id, user_id) DO UPDATE SET option_id = EXCLUDED.option_id;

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
-- choose_step_option : my choice for the step (p_chosen = false withdraws it)
-- ============================================================
CREATE FUNCTION public.choose_step_option(p_option_id UUID, p_chosen BOOLEAN)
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
    INSERT INTO public.outing_step_votes (step_id, user_id, option_id, outing_id)
    VALUES (v_step.id, auth.uid(), p_option_id, v_step.outing_id)
    ON CONFLICT (step_id, user_id) DO UPDATE SET option_id = EXCLUDED.option_id;
  ELSE
    DELETE FROM public.outing_step_votes
    WHERE step_id = v_step.id AND user_id = auth.uid() AND option_id = p_option_id;
  END IF;
END;
$$;

-- ============================================================
-- decide_outing_step : everybody at p_option_id, or one group per chosen option when NULL
-- ============================================================
CREATE FUNCTION public.decide_outing_step(p_step_id UUID, p_option_id UUID DEFAULT NULL)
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
    UPDATE public.planned_outings
    SET choice_status = 'decided', decided_option_id = p_option_id,
      place_id = v_option.place_id, title = v_option.title,
      question_title = COALESCE(question_title, title)
    WHERE id = v_step.id;
    RETURN;
  END IF;

  SELECT count(DISTINCT v.option_id) INTO v_groups
  FROM public.outing_step_votes v
  WHERE v.step_id = v_step.id AND EXISTS (
    SELECT 1 FROM public.outings o
    WHERE o.id = v_step.outing_id AND o.created_by = v.user_id
    UNION ALL
    SELECT 1 FROM public.outing_participants p
    WHERE p.outing_id = v_step.outing_id AND p.user_id = v.user_id
      AND p.status IN ('accepted', 'maybe')
  );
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
-- reopen_outing_step : back to the question, with its options and choices
-- ============================================================
CREATE FUNCTION public.reopen_outing_step(p_step_id UUID)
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
  UPDATE public.planned_outings
  SET choice_status = 'open', decided_option_id = NULL, place_id = NULL,
    title = COALESCE(question_title, title), question_title = NULL
  WHERE id = v_step.id;
END;
$$;

-- ============================================================
-- outing_map_places : places of an outing with their position (steps, options, wishes).
-- SECURITY INVOKER : the caller only gets what the policies let them read.
-- ============================================================
CREATE FUNCTION public.outing_map_places(p_outing_id UUID)
RETURNS TABLE (
  id UUID,
  name TEXT,
  address TEXT,
  category public.place_category,
  google_place_id TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT p.id, p.name, p.address, p.category,
    CASE WHEN p.source = 'google' THEN p.source_id END,
    ST_Y(p.location::geometry), ST_X(p.location::geometry)
  FROM public.places p
  WHERE p.id IN (
    SELECT place_id FROM public.planned_outings
      WHERE outing_id = p_outing_id AND status <> 'cancelled'
    UNION SELECT place_id FROM public.outing_step_options WHERE outing_id = p_outing_id
    UNION SELECT place_id FROM public.outing_activities WHERE outing_id = p_outing_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.lock_outing_step(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION
  public.propose_step_option(UUID, TEXT, UUID),
  public.choose_step_option(UUID, BOOLEAN),
  public.decide_outing_step(UUID, UUID),
  public.reopen_outing_step(UUID),
  public.outing_map_places(UUID)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.propose_step_option(UUID, TEXT, UUID),
  public.choose_step_option(UUID, BOOLEAN),
  public.decide_outing_step(UUID, UUID),
  public.reopen_outing_step(UUID),
  public.outing_map_places(UUID)
TO authenticated;
