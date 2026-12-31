-- ============================================================
-- Migration: friend_groups
-- Description: groups of friends (« Les colocs »), to invite them all in one tap.
--   * private: only their owner sees them, their members are never told
--   * made of accepted friends only, and a member leaves once the friendship ends
--   * a group nobody is left in disappears
-- Tests : supabase/tests/database/friend_groups.test.sql
-- ============================================================

CREATE TABLE public.friend_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT friend_groups_name_length
    CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 30)
);
CREATE INDEX friend_groups_owner_id_idx ON public.friend_groups (owner_id, created_at);

CREATE TABLE public.friend_group_members (
  group_id UUID NOT NULL REFERENCES public.friend_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX friend_group_members_user_id_idx ON public.friend_group_members (user_id);

ALTER TABLE public.friend_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_group_members ENABLE ROW LEVEL SECURITY;

-- Created through create_friend_group only: a group never exists without its members.
REVOKE ALL ON public.friend_groups, public.friend_group_members FROM anon, authenticated;
GRANT SELECT, DELETE ON public.friend_groups TO authenticated;
GRANT UPDATE (name) ON public.friend_groups TO authenticated;
GRANT SELECT ON public.friend_group_members TO authenticated;

CREATE POLICY "Owner reads their groups" ON public.friend_groups FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = owner_id);
CREATE POLICY "Owner renames their groups" ON public.friend_groups FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = owner_id) WITH CHECK ((SELECT auth.uid()) = owner_id);
CREATE POLICY "Owner deletes their groups" ON public.friend_groups FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = owner_id);
CREATE POLICY "Owner reads the members of their groups"
  ON public.friend_group_members FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.friend_groups g
    WHERE g.id = group_id AND g.owner_id = (SELECT auth.uid())
  ));

-- ============================================================
-- Creation: the group and its members at once
-- ============================================================
CREATE FUNCTION public.create_friend_group(p_name TEXT, p_member_ids UUID[])
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_member_ids UUID[];
  v_friend_count INTEGER;
  v_group_id UUID;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  SELECT array_agg(DISTINCT m) INTO v_member_ids FROM unnest(p_member_ids) AS m WHERE m IS NOT NULL;
  IF v_member_ids IS NULL OR cardinality(v_member_ids) NOT BETWEEN 2 AND 50 THEN
    RAISE EXCEPTION 'a group has 2 to 50 members' USING ERRCODE = '22023';
  END IF;

  -- Locked, so that a friendship ending meanwhile still removes its member.
  PERFORM 1 FROM public.friendships
  WHERE status = 'accepted'
    AND ((user_id = v_user AND friend_id = ANY (v_member_ids))
      OR (friend_id = v_user AND user_id = ANY (v_member_ids)))
  FOR SHARE;
  SELECT count(DISTINCT CASE WHEN user_id = v_user THEN friend_id ELSE user_id END)
  INTO v_friend_count
  FROM public.friendships
  WHERE status = 'accepted'
    AND ((user_id = v_user AND friend_id = ANY (v_member_ids))
      OR (friend_id = v_user AND user_id = ANY (v_member_ids)));
  IF v_friend_count <> cardinality(v_member_ids) THEN
    RAISE EXCEPTION 'every member must be an accepted friend' USING ERRCODE = '42501';
  END IF;
  IF (SELECT count(*) FROM public.friend_groups WHERE owner_id = v_user) >= 30 THEN
    RAISE EXCEPTION 'too many groups' USING ERRCODE = '54000';
  END IF;

  INSERT INTO public.friend_groups (owner_id, name) VALUES (v_user, btrim(p_name))
  RETURNING id INTO v_group_id;
  INSERT INTO public.friend_group_members (group_id, user_id)
  SELECT v_group_id, m FROM unnest(v_member_ids) AS m;
  RETURN v_group_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_friend_group(TEXT, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_friend_group(TEXT, UUID[]) TO authenticated;

-- ============================================================
-- Upkeep
-- ============================================================
CREATE FUNCTION public.leave_groups_of_former_friend()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status = 'accepted' THEN
    RETURN NULL;
  END IF;
  DELETE FROM public.friend_group_members m
  USING public.friend_groups g
  WHERE g.id = m.group_id
    AND ((g.owner_id = OLD.user_id AND m.user_id = OLD.friend_id)
      OR (g.owner_id = OLD.friend_id AND m.user_id = OLD.user_id));
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.leave_groups_of_former_friend() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER friendships_leave_groups
  AFTER DELETE OR UPDATE OF status ON public.friendships
  FOR EACH ROW WHEN (OLD.status = 'accepted')
  EXECUTE FUNCTION public.leave_groups_of_former_friend();

CREATE FUNCTION public.delete_empty_friend_group()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.friend_groups g
  WHERE g.id = OLD.group_id
    AND NOT EXISTS (SELECT 1 FROM public.friend_group_members m WHERE m.group_id = g.id);
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.delete_empty_friend_group() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER friend_group_members_delete_empty_group
  AFTER DELETE ON public.friend_group_members
  FOR EACH ROW EXECUTE FUNCTION public.delete_empty_friend_group();
