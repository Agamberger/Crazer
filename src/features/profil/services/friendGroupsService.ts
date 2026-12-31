import { supabase } from '@/shared/lib/supabase';
import { FriendGroup } from '../types';

/** Longest name of a group, as in the database. */
export const FRIEND_GROUP_NAME_MAX_LENGTH = 30;

export const friendGroupsService = {
  /**
   * Groups of the signed-in user, oldest first.
   * @throws when they cannot be loaded.
   */
  async listGroups(): Promise<FriendGroup[]> {
    const { data, error } = await supabase
      .from('friend_groups')
      .select('id, name, friend_group_members(user_id)')
      .order('created_at');
    if (error) throw new Error(`Could not load the groups: ${error.message}`);
    return data.map(({ id, name, friend_group_members: members }) => ({
      id,
      name,
      memberIds: members.map((member) => member.user_id),
    }));
  },

  /**
   * Saves a group of accepted friends.
   * @returns id of the new group.
   * @throws when it is refused.
   */
  async createGroup(name: string, memberIds: ReadonlyArray<string>): Promise<string> {
    const { data, error } = await supabase.rpc('create_friend_group', {
      p_name: name,
      p_member_ids: [...memberIds],
    });
    if (error) throw new Error(`Could not save the group: ${error.message}`);
    return data;
  },

  /** @throws when the group is not renamed. */
  async renameGroup(groupId: string, name: string): Promise<void> {
    const { error } = await supabase
      .from('friend_groups')
      .update({ name })
      .eq('id', groupId)
      .select('id')
      .single();
    if (error) throw new Error(`Could not rename the group: ${error.message}`);
  },

  /** @throws when the group is not deleted. */
  async deleteGroup(groupId: string): Promise<void> {
    const { error } = await supabase.from('friend_groups').delete().eq('id', groupId);
    if (error) throw new Error(`Could not delete the group: ${error.message}`);
  },
};
