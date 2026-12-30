import { useState } from 'react';
import { OutingRow } from '@/shared/types';
import { ActivityResult } from '../types/activities';
import { MomentChoice, MomentVote } from '../types/groupTicket';
import { OutingMember } from '../types/scheduling';
import { proposedWishIds } from '../utils/groupTicketUtils';
import { findVote, proposedVote } from '../utils/momentVoteUtils';
import { useDayChoice } from './useDayChoice';

export interface GroupDecisionInput {
  outing: OutingRow;
  votes: ReadonlyArray<MomentVote>;
  wishes: ReadonlyArray<ActivityResult>;
  members: ReadonlyArray<OutingMember>;
  /** Puts wishes in the programme, in order; resolves `true` once done, and reports a failure. */
  addSteps: (activityIds: ReadonlyArray<string>) => Promise<boolean>;
  onMomentDecided: () => void;
}

export interface UseGroupDecisionResult {
  /** The lines on screen choose what is kept, instead of voting. */
  isPicking: boolean;
  /** Moment about to be kept: the one picked, else the winner of the votes. */
  choice: MomentVote | null;
  /** Wishes about to be kept, in the order they will be done. */
  wishIds: ReadonlyArray<string>;
  isSaving: boolean;
  startPicking: () => void;
  /** Leaves the choice as it is. */
  stopPicking: () => void;
  /** Forgets what was picked: the winner of the votes is proposed again. */
  resetMoment: () => void;
  resetWishes: () => void;
  pickMoment: (choice: MomentChoice) => void;
  toggleWish: (activityId: string) => void;
  decideMoment: () => void;
  decideWishes: () => Promise<void>;
}

/** The choice of the organizer: the winner of the votes is proposed, anything else can be kept. */
export const useGroupDecision = ({
  outing,
  votes,
  wishes,
  members,
  addSteps,
  onMomentDecided,
}: GroupDecisionInput): UseGroupDecisionResult => {
  const [isPicking, setIsPicking] = useState(false);
  const [pickedMoment, setPickedMoment] = useState<MomentChoice | null>(null);
  const [pickedWishIds, setPickedWishIds] = useState<ReadonlyArray<string> | null>(null);
  const [isAddingSteps, setIsAddingSteps] = useState(false);
  // The ticket already shows who has not answered: no second confirmation.
  const { chooseDay, isSaving: isSavingDay } = useDayChoice(outing.id, 0, () => {
    setIsPicking(false);
    onMomentDecided();
  });

  const choice = findVote(votes, pickedMoment) ?? proposedVote(votes);

  const isKnown = (id: string) => wishes.some(({ activity }) => activity.id === id);
  const wishIds = pickedWishIds?.filter(isKnown) ?? proposedWishIds(wishes, members);
  const isSaving = isSavingDay || isAddingSteps;

  return {
    isPicking,
    choice,
    wishIds,
    isSaving,
    startPicking: () => setIsPicking(true),
    stopPicking: () => setIsPicking(false),
    resetMoment: () => {
      setPickedMoment(null);
      setIsPicking(false);
    },
    resetWishes: () => {
      setPickedWishIds(null);
      setIsPicking(false);
    },
    pickMoment: setPickedMoment,
    toggleWish: (id) =>
      setPickedWishIds(
        wishIds.includes(id) ? wishIds.filter((other) => other !== id) : [...wishIds, id],
      ),
    decideMoment: () => {
      if (choice && !isSaving) chooseDay({ day: choice.day, commonSlot: choice.slot });
    },
    decideWishes: async () => {
      if (isSaving || wishIds.length === 0) return;
      setIsAddingSteps(true);
      await addSteps(wishIds);
      setIsAddingSteps(false);
    },
  };
};
