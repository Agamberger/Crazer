import { FriendGroup, UserSearchResult } from '@/features/profil';

/** A group with those of its members who can be invited. */
export interface ReadyGroup {
  id: string;
  name: string;
  members: UserSearchResult[];
}

/** Fewest friends worth saving as a group. */
export const MIN_GROUP_SIZE = 2;

/** Groups that still have someone to invite. */
export const readyGroups = (
  groups: ReadonlyArray<FriendGroup>,
  friends: ReadonlyArray<UserSearchResult>,
): ReadyGroup[] =>
  groups
    .map(({ id, name, memberIds }) => ({
      id,
      name,
      members: friends.filter((friend) => memberIds.includes(friend.id)),
    }))
    .filter(({ members }) => members.length > 0);

export const isGroupSelected = (
  { members }: ReadyGroup,
  selectedIds: ReadonlyArray<string>,
): boolean => members.every(({ id }) => selectedIds.includes(id));

/** Group made of exactly the chosen friends, if there is one. */
export const findExactGroup = (
  groups: ReadonlyArray<ReadyGroup>,
  selectedIds: ReadonlyArray<string>,
): ReadyGroup | null =>
  groups.find(
    (group) => group.members.length === selectedIds.length && isGroupSelected(group, selectedIds),
  ) ?? null;
