import { create } from 'zustand';
import { bindSetToSession, registerUserScopedStore } from '@/shared/store/sessionReset';
import { outingLiveService } from '../services/outingLiveService';
import { OutingPresence } from '../types/live';
import { useOutingsStore } from './useOutingsStore';

interface OutingLiveState {
  presencesByOutingId: Record<string, OutingPresence[]>;
  isSaving: boolean;
  /** Loads who is where; keeps the previous answer when it fails. */
  fetchPresences: (outingId: string) => Promise<void>;
  /** Runs an action of `outingLiveService`, then reloads the outing, even after a failure (thrown):
   * the page may have been out of date. */
  run: (outingId: string, action: () => Promise<void>) => Promise<void>;
}

export const useOutingLiveStore = create<OutingLiveState>((set, get) => ({
  presencesByOutingId: {},
  isSaving: false,

  fetchPresences: async (outingId) => {
    const setLive = bindSetToSession(set);
    try {
      const presences = await outingLiveService.fetchPresences(outingId);
      setLive((state) => ({
        presencesByOutingId: { ...state.presencesByOutingId, [outingId]: presences },
      }));
    } catch {
      // Those known before are still shown; the next change loads them again.
    }
  },

  run: async (outingId, action) => {
    const setLive = bindSetToSession(set);
    setLive({ isSaving: true });
    try {
      await action();
    } finally {
      await Promise.all([
        useOutingsStore.getState().refreshOuting(outingId),
        get().fetchPresences(outingId),
      ]);
      setLive({ isSaving: false });
    }
  },
}));

// Data of the logged-in account: cleared on logout.
registerUserScopedStore(useOutingLiveStore);
