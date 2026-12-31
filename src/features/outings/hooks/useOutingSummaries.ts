import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/features/auth';
import { useOutingSummariesStore } from '../store/useOutingSummariesStore';
import { OutingSummary } from '../types/outingSummary';

export interface UseOutingSummariesResult {
  summariesByOutingId: Readonly<Record<string, OutingSummary>>;
  refresh: () => Promise<void>;
}

/** What tells the user's outings apart in a list, loaded again each time the screen is shown. */
export const useOutingSummaries = (): UseOutingSummariesResult => {
  const userId = useAuth().user?.id;
  const summariesByOutingId = useOutingSummariesStore((state) => state.summariesByOutingId);
  const fetchSummaries = useOutingSummariesStore((state) => state.fetchSummaries);

  const refresh = useCallback(
    async () => (userId ? fetchSummaries(userId) : undefined),
    [userId, fetchSummaries],
  );
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  return { summariesByOutingId, refresh };
};
