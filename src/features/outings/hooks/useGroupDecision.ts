import { useState } from 'react';
import { OutingRow } from '@/shared/types';
import { ActivityResult } from '../types/activities';
import { DayKey, DayRecap, OutingMember } from '../types/scheduling';
import { proposedDay, proposedWishIds } from '../utils/groupTicketUtils';
import { useDayChoice } from './useDayChoice';

export interface GroupDecisionInput {
  outing: OutingRow;
  recaps: ReadonlyArray<DayRecap>;
  wishes: ReadonlyArray<ActivityResult>;
  members: ReadonlyArray<OutingMember>;
  /** Puts wishes in the programme, in order; resolves `true` once done, and reports a failure. */
  addSteps: (activityIds: ReadonlyArray<string>) => Promise<boolean>;
  onDayDecided: () => void;
}

export interface UseGroupDecisionResult {
  /** The lines on screen choose what is kept, instead of voting. */
  isPicking: boolean;
  /** Day about to be kept: the one picked, else the winner of the votes. */
  day: DayKey | null;
  /** Wishes about to be kept, in the order they will be done. */
  wishIds: ReadonlyArray<string>;
  isSaving: boolean;
  startPicking: () => void;
  /** Leaves the choice as it is. */
  stopPicking: () => void;
  /** Forgets what was picked: the winner of the votes is proposed again. */
  resetDay: () => void;
  resetWishes: () => void;
  pickDay: (day: DayKey) => void;
  toggleWish: (activityId: string) => void;
  decideDay: () => void;
  decideWishes: () => Promise<void>;
}

/** The choice of the organizer: the winner of the votes is proposed, anything else can be kept. */
export const useGroupDecision = ({
  outing,
  recaps,
  wishes,
  members,
  addSteps,
  onDayDecided,
}: GroupDecisionInput): UseGroupDecisionResult => {
  const [isPicking, setIsPicking] = useState(false);
  const [pickedDay, setPickedDay] = useState<DayKey | null>(null);
  const [pickedWishIds, setPickedWishIds] = useState<ReadonlyArray<string> | null>(null);
  const [isAddingSteps, setIsAddingSteps] = useState(false);
  // The ticket already shows who has not answered: no second confirmation.
  const { chooseDay, isSaving: isSavingDay } = useDayChoice(outing.id, 0, onDayDecided);

  const recapOf = (key: DayKey | null) =>
    recaps.find(({ day, commonSlot }) => day === key && commonSlot !== null);
  const day = recapOf(pickedDay)?.day ?? proposedDay(recaps);

  const isKnown = (id: string) => wishes.some(({ activity }) => activity.id === id);
  const wishIds = pickedWishIds?.filter(isKnown) ?? proposedWishIds(wishes, members);
  const isSaving = isSavingDay || isAddingSteps;

  return {
    isPicking,
    day,
    wishIds,
    isSaving,
    startPicking: () => setIsPicking(true),
    stopPicking: () => setIsPicking(false),
    resetDay: () => {
      setPickedDay(null);
      setIsPicking(false);
    },
    resetWishes: () => {
      setPickedWishIds(null);
      setIsPicking(false);
    },
    pickDay: (key) => {
      setPickedDay(key);
      setIsPicking(false);
    },
    toggleWish: (id) =>
      setPickedWishIds(
        wishIds.includes(id) ? wishIds.filter((other) => other !== id) : [...wishIds, id],
      ),
    decideDay: () => {
      const recap = recapOf(day);
      if (recap && !isSaving) chooseDay(recap);
    },
    decideWishes: async () => {
      if (isSaving || wishIds.length === 0) return;
      setIsAddingSteps(true);
      await addSteps(wishIds);
      setIsAddingSteps(false);
    },
  };
};
