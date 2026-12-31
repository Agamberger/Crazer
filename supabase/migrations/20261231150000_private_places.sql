-- ============================================================
-- Private places: an address someone saves (« Chez Tom »), to propose it to their groups.
--
-- It is a `places` row with `is_public = false`: `search_places` never returns it, and its owner
-- could already read it. The groups it is proposed to can now read it too.
-- ============================================================

-- A private place is only shared by its owner: the outing must be one of theirs as well, so that
-- nobody can take an address to another group. Whoever declined no longer reads it.
CREATE OR REPLACE FUNCTION public.is_place_shared_with_me(p_place_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.places p
    JOIN (
      SELECT place_id, outing_id FROM public.outing_activities
      UNION ALL
      SELECT place_id, outing_id FROM public.outing_step_options
      UNION ALL
      SELECT place_id, outing_id FROM public.planned_outings
    ) used ON used.place_id = p.id
    JOIN public.outings o ON o.id = used.outing_id
    WHERE p.id = p_place_id
      AND (o.created_by = p.created_by OR EXISTS (
        SELECT 1 FROM public.outing_participants owner
        WHERE owner.outing_id = o.id AND owner.user_id = p.created_by
      ))
      AND (o.created_by = auth.uid() OR EXISTS (
        SELECT 1 FROM public.outing_participants me
        WHERE me.outing_id = o.id AND me.user_id = auth.uid() AND me.status <> 'declined'
      ))
  );
$$;

REVOKE ALL ON FUNCTION public.is_place_shared_with_me(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_place_shared_with_me(UUID) TO authenticated;

-- `is_public` is tested first: the function never runs for a public place.
CREATE POLICY "Membres peuvent lire les lieux privés de leurs sorties"
  ON public.places FOR SELECT TO authenticated
  USING (NOT is_public AND public.is_place_shared_with_me(id));

CREATE INDEX places_private_owner_idx ON public.places (created_by) WHERE NOT is_public;

-- Deleting an account only empties `created_by`: a private address must not outlive its owner.
CREATE OR REPLACE FUNCTION public.delete_ownerless_private_place()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.places WHERE id = NEW.id;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_ownerless_private_place() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER places_delete_ownerless_private
  AFTER UPDATE OF created_by ON public.places
  FOR EACH ROW
  WHEN (NEW.created_by IS NULL AND NOT NEW.is_public)
  EXECUTE FUNCTION public.delete_ownerless_private_place();
