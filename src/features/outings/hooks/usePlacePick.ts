import { useCallback, useState } from 'react';
import { StepOption, ThreadStep } from '../types/thread';
import { winningOption } from '../utils/liveTicketUtils';

export interface UsePlacePickResult {
  /** Step whose place is being chosen for everybody. */
  stepId: string | null;
  /** Place about to be kept: the winner of the votes until another one is touched. */
  option: StepOption | null;
  start: (item: ThreadStep) => void;
  select: (optionId: string) => void;
  /** Goes back to the votes, which have not changed. */
  stop: () => void;
}

interface Pick {
  stepId: string;
  optionId: string | null;
}

/** The place the organizer is about to choose for everybody: nothing is saved here. */
export const usePlacePick = (steps: ReadonlyArray<ThreadStep>): UsePlacePickResult => {
  const [pick, setPick] = useState<Pick | null>(null);
  // Somebody else may have settled the question meanwhile.
  const item = steps.find(({ step }) => step.id === pick?.stepId);
  const options = item?.kind === 'poll' ? item.options : null;

  return {
    stepId: options && pick ? pick.stepId : null,
    option: options?.find(({ option }) => option.id === pick?.optionId)?.option ?? null,
    start: (chosen) =>
      setPick({
        stepId: chosen.step.id,
        optionId:
          chosen.kind === 'poll' ? (winningOption(chosen.options)?.option.id ?? null) : null,
      }),
    select: (optionId) => setPick((current) => current && { ...current, optionId }),
    stop: useCallback(() => setPick(null), []),
  };
};
