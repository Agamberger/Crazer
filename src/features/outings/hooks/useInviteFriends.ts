import { useMemo, useState } from 'react';
import { UserSearchResult } from '@/features/profil';
import { OutingRow } from '@/shared/types';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { FriendsStatus } from '../types/creation';
import { PanelFeedback } from '../types/hub';
import { OutingMember } from '../types/scheduling';
import { toggleAll } from '../utils/inviteeUtils';
import { useAcceptedFriends } from './useAcceptedFriends';

export interface UseInviteFriendsResult {
  /** Friends who can be invited: not members yet, or members who declined. */
  invitableFriends: UserSearchResult[];
  /** Friends chosen, in the order of the list. */
  invitees: UserSearchResult[];
  /** Chooses these friends, or takes them back when they all are already chosen. */
  toggle: (ids: ReadonlyArray<string>) => void;
  friendsStatus: FriendsStatus;
  retryFriends: () => void;
  isInviting: boolean;
  feedback: PanelFeedback | null;
  /** Sends the invitations; resolves with `true` on success. */
  invite: () => Promise<boolean>;
}

/**
 * Selection and sending of new invitations for an existing outing (organizer).
 * @param outing the outing to invite to (`null` while loading).
 * @param members current participants, to leave out the friends already invited.
 * @param enabled loads the friends list only when true (the organizer opened « Qui ? »).
 */
export const useInviteFriends = (
  outing: Pick<OutingRow, 'id' | 'created_by'> | null,
  members: ReadonlyArray<OutingMember>,
  enabled: boolean,
): UseInviteFriendsResult => {
  const { friends, friendsStatus, retryFriends } = useAcceptedFriends(enabled);
  const inviteFriends = useOutingSchedulingStore((state) => state.inviteFriends);
  const isInviting = useOutingSchedulingStore((state) => state.isSubmitting);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<PanelFeedback | null>(null);

  const invitableFriends = useMemo(() => {
    const blockedIds = new Set(
      members.filter((member) => member.status !== 'declined').map((member) => member.userId),
    );
    return friends.filter((friend) => !blockedIds.has(friend.id));
  }, [friends, members]);

  const invitees = invitableFriends.filter(({ id }) => selectedIds.includes(id));

  const invite = async () => {
    if (!outing || invitees.length === 0) return false;
    try {
      const count = await inviteFriends(
        outing,
        invitees.map(({ id }) => id),
      );
      setFeedback({
        tone: 'success',
        message: `Invitation envoyée à ${count} ami${count > 1 ? 's' : ''}.`,
      });
      setSelectedIds([]);
      return true;
    } catch {
      setFeedback({
        tone: 'error',
        message: 'Impossible d’envoyer les invitations. Réessaie dans un instant.',
      });
      return false;
    }
  };

  return {
    invitableFriends,
    invitees,
    toggle: (ids) => {
      setFeedback(null);
      setSelectedIds((current) => toggleAll(current, ids));
    },
    friendsStatus,
    retryFriends,
    isInviting,
    feedback,
    invite,
  };
};
