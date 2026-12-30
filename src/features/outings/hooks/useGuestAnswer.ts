import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { InvitationResponse, useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { ActivityResult } from '../types/activities';
import { DayKey, OutingScheduling } from '../types/scheduling';
import { DEFAULT_TIME_RANGE, memberSlotsByDay, slotsToPayload } from '../utils/availabilityUtils';

/** Time the stamp stays before the page of the outing takes over. */
export const STAMP_DURATION_MS = 1250;

export type StampedResponse = Exclude<InvitationResponse, 'declined'>;

export interface UseGuestAnswerResult {
  selectedDays: DayKey[];
  selectedWishIds: string[];
  /** The guest touched a day or a wish. */
  hasChosen: boolean;
  toggleDay: (day: DayKey) => void;
  toggleWish: (activityId: string) => void;
  isSaving: boolean;
  /** The answer is saved, and stamped on the ticket. */
  stamp: StampedResponse | null;
  answer: (response: InvitationResponse) => Promise<void>;
}

export interface GuestAnswerParams {
  outing: Pick<OutingRow, 'id' | 'created_by'>;
  scheduling: OutingScheduling;
  wishes: ReadonlyArray<ActivityResult>;
  userId: string;
  /** True from the answer until its stamp was seen: the ticket stays on screen meanwhile. */
  onHold: (isHeld: boolean) => void;
}

type Changes = Readonly<Record<string, boolean>>;

/**
 * Everything a guest chooses on the ticket, sent at once with their answer: nothing is saved
 * before. The wishes come after the answer, because only someone who comes may vote.
 */
export const useGuestAnswer = ({
  outing,
  scheduling,
  wishes,
  userId,
  onHold,
}: GuestAnswerParams): UseGuestAnswerResult => {
  const [dayChanges, setDayChanges] = useState<Changes>({});
  const [wishChanges, setWishChanges] = useState<Changes>({});
  const [isSaving, setIsSaving] = useState(false);
  const [stamp, setStamp] = useState<StampedResponse | null>(null);
  const isAnswering = useRef(false);

  const mySlots = memberSlotsByDay(scheduling.availabilities, userId);
  const organizerSlots = memberSlotsByDay(scheduling.availabilities, outing.created_by);
  const isDaySelected = (day: DayKey) => dayChanges[day] ?? mySlots[day] !== undefined;
  const isWishSelected = ({ activity, myVote }: ActivityResult) =>
    wishChanges[activity.id] ?? myVote === 'accepted';
  const selectedDays = [...scheduling.days].sort().filter(isDaySelected);
  const selectedWishIds = wishes.filter(isWishSelected).map(({ activity }) => activity.id);

  const release = useCallback(() => {
    isAnswering.current = false;
    onHold(false);
  }, [onHold]);

  useEffect(() => {
    if (!stamp) return undefined;
    const timer = setTimeout(() => {
      setStamp(null);
      release();
    }, STAMP_DURATION_MS);
    return () => clearTimeout(timer);
  }, [stamp, release]);

  const saveWishes = async () => {
    const changed = wishes.filter((wish) => isWishSelected(wish) !== (wish.myVote === 'accepted'));
    for (const wish of changed) {
      await useActivityVotesStore
        .getState()
        .vote(outing.id, wish.activity.id, userId, isWishSelected(wish) ? 'accepted' : null);
    }
  };

  const save = async (response: InvitationResponse) => {
    const { respondToInvitation, fetchScheduling } = useOutingSchedulingStore.getState();
    const slots = Object.fromEntries(
      selectedDays.map((day) => [day, mySlots[day] ?? organizerSlots[day] ?? [DEFAULT_TIME_RANGE]]),
    );
    const isDeclined = response === 'declined';
    await respondToInvitation(
      outing.id,
      response,
      isDeclined ? [] : slotsToPayload(selectedDays, slots),
    );
    if (!isDeclined) {
      await saveWishes().catch(() =>
        toast.error('Ta réponse est enregistrée, mais pas toutes tes envies.', { title: 'Oups' }),
      );
    }
    await fetchScheduling(outing);
  };

  const answer = async (response: InvitationResponse) => {
    if (isAnswering.current) return;
    isAnswering.current = true;
    onHold(true);
    setIsSaving(true);
    try {
      await save(response);
      if (response === 'declined') {
        setDayChanges({});
        setWishChanges({});
        release();
      } else {
        setStamp(response);
      }
    } catch {
      toast.error('Impossible d’enregistrer ta réponse. Réessaie.', { title: 'Erreur' });
      release();
    } finally {
      setIsSaving(false);
    }
  };

  return {
    selectedDays,
    selectedWishIds,
    hasChosen: Object.keys(dayChanges).length + Object.keys(wishChanges).length > 0,
    toggleDay: (day) => setDayChanges((changes) => ({ ...changes, [day]: !isDaySelected(day) })),
    toggleWish: (activityId) =>
      setWishChanges((changes) => ({
        ...changes,
        [activityId]: !selectedWishIds.includes(activityId),
      })),
    isSaving,
    stamp,
    answer,
  };
};
