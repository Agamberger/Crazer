import { create } from 'zustand';
import { bindSetToSession, registerUserScopedStore } from '@/shared/store/sessionReset';
import { stepChoicesService } from '../services/stepChoicesService';
import { StepChoicesData } from '../types/thread';
import { useOutingsStore } from './useOutingsStore';

interface StepChoicesState {
  choicesByOutingId: Record<string, StepChoicesData>;
  /** Outings whose last loading failed (the data loaded before is kept). */
  failedByOutingId: Record<string, boolean>;
  isSaving: boolean;

  /** Loads the options, choices and places; keeps the previous ones when it fails. */
  fetchStepChoices: (outingId: string) => Promise<void>;
  /** The actions below throw on failure and reload the outing's steps on success. */
  proposeOption: (
    outingId: string,
    stepId: string,
    title: string,
    placeId: string | null,
  ) => Promise<void>;
  chooseOption: (outingId: string, optionId: string, chosen: boolean) => Promise<void>;
  decideStep: (outingId: string, stepId: string, optionId: string | null) => Promise<void>;
  reopenStep: (outingId: string, stepId: string) => Promise<void>;
}

export const useStepChoicesStore = create<StepChoicesState>((set, get) => {
  const mutate = async (outingId: string, action: () => Promise<void>): Promise<void> => {
    const setLive = bindSetToSession(set);
    setLive({ isSaving: true });
    try {
      await action();
      await Promise.all([
        get().fetchStepChoices(outingId),
        useOutingsStore.getState().fetchPlannedOutings(outingId),
      ]);
    } finally {
      setLive({ isSaving: false });
    }
  };

  return {
    choicesByOutingId: {},
    failedByOutingId: {},
    isSaving: false,

    fetchStepChoices: async (outingId) => {
      const setLive = bindSetToSession(set);
      try {
        const data = await stepChoicesService.fetchStepChoices(outingId);
        setLive((state) => ({
          choicesByOutingId: { ...state.choicesByOutingId, [outingId]: data },
          failedByOutingId: { ...state.failedByOutingId, [outingId]: false },
        }));
      } catch {
        setLive((state) => ({
          failedByOutingId: { ...state.failedByOutingId, [outingId]: true },
        }));
      }
    },

    proposeOption: (outingId, stepId, title, placeId) =>
      mutate(outingId, () => stepChoicesService.proposeOption(stepId, title, placeId)),
    chooseOption: (outingId, optionId, chosen) =>
      mutate(outingId, () => stepChoicesService.chooseOption(optionId, chosen)),
    decideStep: (outingId, stepId, optionId) =>
      mutate(outingId, () => stepChoicesService.decideStep(stepId, optionId)),
    reopenStep: (outingId, stepId) => mutate(outingId, () => stepChoicesService.reopenStep(stepId)),
  };
});

// Data of the logged-in account: cleared on logout.
registerUserScopedStore(useStepChoicesStore);
