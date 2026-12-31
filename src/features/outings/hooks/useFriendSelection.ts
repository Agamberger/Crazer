import { useEffect, useMemo, useState } from 'react';
import { useFriendGroupsStore, UserSearchResult } from '@/features/profil';
import { staggerDelay } from '../utils/flightUtils';
import { findExactGroup, MIN_GROUP_SIZE, ReadyGroup, readyGroups } from '../utils/friendGroupUtils';
import { searchByName, searchFriends } from '../utils/friendSearch';

export interface FriendSelectionOptions {
  friends: ReadonlyArray<UserSearchResult>;
  selectedIds: ReadonlyArray<string>;
  /** Chooses these friends, or takes them back when they all are already chosen. */
  onToggle: (ids: ReadonlyArray<string>) => void;
}

export interface FriendSelection {
  query: string;
  setQuery: (query: string) => void;
  hasGroups: boolean;
  /** Friends and groups found by the search, all of them without one. */
  friends: UserSearchResult[];
  groups: ReadyGroup[];
  toggleFriend: (id: string) => void;
  toggleGroup: (group: ReadyGroup) => void;
  /** Chooses the best match not chosen yet: a friend first, else a group. */
  pickFirst: () => void;
  /** Wait before a friend hops: those chosen together move one after another. */
  hopDelayOf: (id: string) => number;
  /** Chosen by the last tap. */
  isJustToggled: (id: string) => boolean;
  /** Group made of exactly the chosen friends. */
  exactGroup: ReadyGroup | null;
  /** The chosen friends can be saved as a new group. */
  canSaveGroup: boolean;
}

/** Search and choice of friends, one by one or by group. */
export const useFriendSelection = ({
  friends,
  selectedIds,
  onToggle,
}: FriendSelectionOptions): FriendSelection => {
  const savedGroups = useFriendGroupsStore((state) => state.groups);
  const fetchGroups = useFriendGroupsStore((state) => state.fetchGroups);
  const [query, setQuery] = useState('');
  const [lastToggledIds, setLastToggledIds] = useState<ReadonlyArray<string>>([]);

  useEffect(() => {
    void fetchGroups();
  }, [fetchGroups]);

  const allGroups = useMemo(() => readyGroups(savedGroups, friends), [savedGroups, friends]);
  const foundFriends = useMemo(() => searchFriends(friends, query), [friends, query]);
  const foundGroups = useMemo(
    () => searchByName(allGroups, query, ({ name }) => name),
    [allGroups, query],
  );
  const exactGroup = findExactGroup(allGroups, selectedIds);

  const toggle = (ids: ReadonlyArray<string>) => {
    const missing = ids.filter((id) => !selectedIds.includes(id));
    setLastToggledIds(missing.length > 0 ? missing : ids);
    onToggle(ids);
    setQuery('');
  };
  const toggleFriend = (id: string) => toggle([id]);
  const toggleGroup = ({ members }: ReadyGroup) => toggle(members.map(({ id }) => id));

  const pickFirst = () => {
    const friend = foundFriends.find(({ id }) => !selectedIds.includes(id));
    if (friend) toggleFriend(friend.id);
    else if (foundFriends.length === 0 && foundGroups.length > 0) toggleGroup(foundGroups[0]);
  };

  return {
    query,
    setQuery,
    hasGroups: allGroups.length > 0,
    friends: foundFriends,
    groups: foundGroups,
    toggleFriend,
    toggleGroup,
    pickFirst,
    hopDelayOf: (id) => staggerDelay(lastToggledIds.indexOf(id)),
    isJustToggled: (id) => lastToggledIds.includes(id),
    exactGroup,
    canSaveGroup: selectedIds.length >= MIN_GROUP_SIZE && !exactGroup,
  };
};
