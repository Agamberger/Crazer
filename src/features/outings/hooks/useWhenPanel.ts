import { useEffect, useMemo, useRef, useState } from 'react';
import { isValidTimeRange, TimeRange } from '@/shared/components';
import { OutingRow } from '@/shared/types';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { PanelFeedback } from '../types/hub';
import { DayChanges, DayKey, DaySlots, OutingScheduling } from '../types/scheduling';
import {
  applyDayChanges,
  attendingMembers,
  dayChangesBetween,
  DEFAULT_TIME_RANGE,
  haveSameDays,
  haveSameSlots,
  memberSlotsByDay,
  organizerSlotsOn,
  slotsToPayload,
} from '../utils/availabilityUtils';
import { useDayChoice, UseDayChoiceResult } from './useDayChoice';

export interface UseWhenPanelParams {
  visible: boolean;
  outing: OutingRow;
  scheduling: OutingScheduling | null;
  userId: string | null;
  /** Chooses the day, and the days to choose from. */
  canChooseDay: boolean;
  pendingCount: number;
}

export interface UseWhenPanelResult {
  /** First day that can be proposed, refreshed each time the panel opens. */
  today: Date;
  /** Candidate days, with my changes. */
  days: DayKey[];
  /** The days change while none is chosen. */
  canEditDays: boolean;
  setDays: (days: DayKey[]) => void;
  /** Organizer and members who said yes or « peut-être » give their slots. */
  canGiveSlots: boolean;
  mySlots: DaySlots;
  setAvailable: (day: DayKey, available: boolean) => void;
  setSlots: (day: DayKey, slots: TimeRange[]) => void;
  canSave: boolean;
  isSaving: boolean;
  save: () => Promise<void>;
  feedback: PanelFeedback | null;
  dayChoice: UseDayChoiceResult;
  /** Removes the chosen date, so that the days can be changed again. */
  clearDay: () => Promise<void>;
}

const areRangesValid = (slots: DaySlots): boolean =>
  Object.values(slots).flat().every(isValidTimeRange);

/**
 * State of the « Quand ? » panel: candidate days, my slots per day and the choice
 * of the day. My slots follow the saved data until I edit them (data loaded after the panel
 * opened included); the days always do, with my changes on top. Drafts are reset each time the
 * panel opens.
 */
export const useWhenPanel = ({
  visible,
  outing,
  scheduling,
  userId,
  canChooseDay,
  pendingCount,
}: UseWhenPanelParams): UseWhenPanelResult => {
  const saveDays = useOutingSchedulingStore((state) => state.saveDays);
  const saveMySlots = useOutingSchedulingStore((state) => state.saveMySlots);
  const isSaving = useOutingSchedulingStore((state) => state.isSubmitting);
  const [feedback, setFeedback] = useState<PanelFeedback | null>(null);
  const [today, setToday] = useState(() => new Date());

  const savedDays = useMemo(() => scheduling?.days ?? [], [scheduling]);
  const savedSlots = useMemo(
    () => (scheduling && userId ? memberSlotsByDay(scheduling.availabilities, userId) : {}),
    [scheduling, userId],
  );
  const [dayChanges, setDayChanges] = useState<DayChanges>({});
  const [draftSlots, setDraftSlots] = useState<DaySlots>(savedSlots);

  const wasVisible = useRef(visible);
  const isEdited = useRef(false);
  useEffect(() => {
    const isOpening = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (isOpening) {
      isEdited.current = false;
      setDayChanges({});
      setFeedback(null);
      setToday(new Date());
    }
    if (!visible || isEdited.current) return;
    setDraftSlots(savedSlots);
  }, [visible, savedSlots]);

  const dayChoice = useDayChoice(
    outing.id,
    pendingCount,
    () => setFeedback({ tone: 'success', message: 'La sortie est planifiée.' }),
    false,
    () => setFeedback({ tone: 'error', message: 'Impossible de planifier la sortie.' }),
  );

  const canEditDays = canChooseDay && !outing.start_date;
  const days = useMemo(
    () => (canEditDays ? applyDayChanges(savedDays, dayChanges) : savedDays),
    [canEditDays, savedDays, dayChanges],
  );
  const canGiveSlots =
    outing.created_by === userId ||
    attendingMembers(scheduling?.members ?? []).some((member) => member.userId === userId);

  const daysChanged = !haveSameDays(days, savedDays);
  const slotsChanged = canGiveSlots && !haveSameSlots(draftSlots, savedSlots);

  /** A day added is a day its author is available, with the default slot (editable). */
  const setDays = (next: DayKey[]) => {
    isEdited.current = true;
    setFeedback(null);
    const added = next.filter((day) => !days.includes(day));
    setDayChanges(dayChangesBetween(savedDays, next));
    setDraftSlots((current) => ({
      ...Object.fromEntries(Object.entries(current).filter(([day]) => next.includes(day))),
      ...Object.fromEntries(added.map((day) => [day, [DEFAULT_TIME_RANGE]])),
    }));
  };

  const setAvailable = (day: DayKey, available: boolean) => {
    isEdited.current = true;
    setFeedback(null);
    const proposed = savedSlots[day] ?? organizerSlotsOn(scheduling, outing.created_by, day);
    setDraftSlots((current) => {
      const { [day]: removed, ...others } = current;
      return available ? { ...others, [day]: removed ?? proposed } : others;
    });
  };

  const setSlots = (day: DayKey, slots: TimeRange[]) => {
    isEdited.current = true;
    setFeedback(null);
    setDraftSlots((current) => ({ ...current, [day]: slots }));
  };

  const save = async () => {
    try {
      const keptDays = daysChanged ? await saveDays(outing, dayChanges) : days;
      setDayChanges((current) => (current === dayChanges ? {} : current));
      if (slotsChanged || daysChanged) {
        await saveMySlots(outing, slotsToPayload(keptDays, draftSlots));
      }
      setFeedback({ tone: 'success', message: 'C’est enregistré.' });
    } catch {
      setFeedback({
        tone: 'error',
        message: 'Impossible d’enregistrer. Réessaie dans un instant.',
      });
    }
  };

  const clearDay = async () => {
    const cleared = await dayChoice.clearDay();
    setFeedback(
      cleared
        ? { tone: 'success', message: 'La date est retirée : tu peux changer les jours.' }
        : { tone: 'error', message: 'Impossible de retirer la date.' },
    );
  };

  return {
    today,
    days,
    canEditDays,
    setDays,
    canGiveSlots,
    mySlots: draftSlots,
    setAvailable,
    setSlots,
    canSave:
      scheduling !== null &&
      (daysChanged || slotsChanged) &&
      areRangesValid(draftSlots) &&
      !isSaving,
    isSaving,
    save,
    feedback,
    dayChoice,
    clearDay,
  };
};
