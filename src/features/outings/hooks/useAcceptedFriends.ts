import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/features/auth';
import { UserSearchResult, useFriendsStore } from '@/features/profil';
import { FriendsStatus } from '../types/creation';

export interface UseAcceptedFriendsResult {
  friends: UserSearchResult[];
  /** `error` when the last loading failed; the friends already known are still given. */
  friendsStatus: FriendsStatus;
  retryFriends: () => void;
}

/**
 * Friends of the user who can be invited to an outing.
 * @param enabled loads the list only when true.
 */
export const useAcceptedFriends = (enabled: boolean = true): UseAcceptedFriendsResult => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const allFriends = useFriendsStore((state) => state.friends);
  const fetchFriendsList = useFriendsStore((state) => state.fetchFriendsList);
  const [friendsStatus, setFriendsStatus] = useState<FriendsStatus>('loading');
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const loadFriends = useCallback(async () => {
    if (!enabled || !userId) return;
    setFriendsStatus('loading');
    await fetchFriendsList(userId);
    if (isMounted.current) {
      setFriendsStatus(useFriendsStore.getState().error ? 'error' : 'ready');
    }
  }, [enabled, userId, fetchFriendsList]);

  useEffect(() => {
    void loadFriends();
  }, [loadFriends]);

  const friends = useMemo(
    () => allFriends.filter((friend) => friend.friendshipStatus === 'accepted'),
    [allFriends],
  );

  return { friends, friendsStatus, retryFriends: () => void loadFriends() };
};
