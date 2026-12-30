import { useMemo, useRef } from 'react';
import { TimeRange } from '@/shared/components';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { MomentChoice, MomentVote } from '../types/groupTicket';
import { DaySlots, OutingScheduling } from '../types/scheduling';
import {
  memberSlotsByDay,
  organizerSlotsOn,
  slotsToPayload,
  toDayKey,
} from '../utils/availabilityUtils';
import { clipToMoment } from '../utils/momentUtils';
import {
  choiceId,
  findVote,
  hoursOfMoment,
  momentVotes,
  toggleMomentSlots,
} from '../utils/momentVoteUtils';

export interface UseMomentVotesResult {
  /** Moments somebody can, in the order of the calendar. */
  votes: MomentVote[];
  /** The user can at least once. */
  hasVoted: boolean;
  isSaving: boolean;
  /** Votes for a moment, proposing it when nobody did, or takes the vote back. */
  toggle: (choice: MomentChoice) => Promise<void>;
  /** Votes for every proposed moment, keeping the hours already given. */
  takeAll: () => Promise<void>;
}

/**
 * Votes of the group on the moments of the calendar, read from everybody's slots.
 * @param now moments already over are left out.
 */
export const useMomentVotes = (
  outing: OutingRow,
  scheduling: OutingScheduling | null,
  userId: string,
  now: Date,
): UseMomentVotesResult => {
  const isSaving = useOutingSchedulingStore((state) => state.isSubmitting);
  const voteSlots = useOutingSchedulingStore((state) => state.voteSlots);
  /** Hours of the votes taken back on this page, given back when they are cast again. */
  const removedHours = useRef<Record<string, TimeRange[]>>({});

  const votes = useMemo(
    () => (scheduling ? momentVotes(scheduling.availabilities, scheduling.members, now) : []),
    [scheduling, now],
  );
  const mySlots = useMemo(
    () => (scheduling ? memberSlotsByDay(scheduling.availabilities, userId) : {}),
    [scheduling, userId],
  );

  const isMine = (vote: MomentVote | undefined): boolean =>
    vote?.voters.some((voter) => voter.userId === userId) ?? false;

  /** My hours from before, else those of the organizer, so that the answers overlap. */
  const offeredHours = (choice: MomentChoice): TimeRange[] =>
    hoursOfMoment(choice.moment, [
      removedHours.current[choiceId(choice)] ?? [],
      scheduling
        ? (memberSlotsByDay(scheduling.availabilities, outing.created_by)[choice.day] ?? [])
        : [],
    ]);

  const save = async (slots: DaySlots) => {
    try {
      await voteSlots(outing, slotsToPayload(Object.keys(slots), slots));
    } catch {
      toast.error('Impossible d’enregistrer ta dispo.', { title: 'Erreur' });
    }
  };

  const toggle = async (choice: MomentChoice) => {
    if (!scheduling || isSaving) return;
    if (isMine(findVote(votes, choice))) {
      removedHours.current[choiceId(choice)] = clipToMoment(
        mySlots[choice.day] ?? [],
        choice.moment,
      );
    }
    await save(toggleMomentSlots(mySlots, choice, offeredHours(choice)));
  };

  const takeAll = async () => {
    if (!scheduling || isSaving) return;
    const withVotes = votes
      .filter((vote) => !isMine(vote))
      .reduce((slots, vote) => toggleMomentSlots(slots, vote, offeredHours(vote)), mySlots);
    const withoutVotes = scheduling.days.filter((day) => day >= toDayKey(now) && !withVotes[day]);
    await save({
      ...withVotes,
      ...Object.fromEntries(
        withoutVotes.map((day) => [day, organizerSlotsOn(scheduling, outing.created_by, day)]),
      ),
    });
  };

  return { votes, hasVoted: Object.keys(mySlots).length > 0, isSaving, toggle, takeAll };
};
