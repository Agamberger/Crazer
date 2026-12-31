import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/features/auth';
import { outingSchedulingService } from '../services/outingSchedulingService';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { OutingInvitation } from '../types/scheduling';

export interface UseReceivedInvitationsResult {
  invitations: OutingInvitation[];
  refresh: () => Promise<void>;
}

/** The invitations the user has not answered, up to date and live while the screen is shown. */
export const useReceivedInvitations = (): UseReceivedInvitationsResult => {
  const userId = useAuth().user?.id;
  const invitations = useOutingSchedulingStore((state) => state.invitations);
  const fetchInvitations = useOutingSchedulingStore((state) => state.fetchInvitations);

  const refresh = useCallback(async () => {
    if (userId) await fetchInvitations(userId);
  }, [userId, fetchInvitations]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return undefined;
      void refresh();
      return outingSchedulingService.subscribeToMyInvitations(userId, () => {
        void refresh();
      });
    }, [userId, refresh]),
  );

  return { invitations, refresh };
};
