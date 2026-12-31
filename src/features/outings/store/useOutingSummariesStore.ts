import { create } from 'zustand';
import { bindSetToSession, registerUserScopedStore } from '@/shared/store/sessionReset';
import { outingSummariesService } from '../services/outingSummariesService';
import { OutingSummary } from '../types/outingSummary';

interface OutingSummariesState {
  summariesByOutingId: Record<string, OutingSummary>;
  /** Loads the summaries of the user's outings; the ones already shown stay after a failure. */
  fetchSummaries: (userId: string) => Promise<void>;
}

export const useOutingSummariesStore = create<OutingSummariesState>((set) => ({
  summariesByOutingId: {},

  fetchSummaries: async (userId) => {
    const setLive = bindSetToSession(set);
    try {
      setLive({ summariesByOutingId: await outingSummariesService.fetchMySummaries(userId) });
    } catch {
      // The outings are still listed, with their name and date.
    }
  },
}));

// Data of the logged-in account: cleared on logout.
registerUserScopedStore(useOutingSummariesStore);
