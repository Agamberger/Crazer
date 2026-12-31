import { useCallback, useEffect, useMemo, useState } from 'react';
import { TimeRange } from '@/shared/components';
import { useAuth } from '@/features/auth';
import { useDebouncedCallback } from '@/shared/hooks/useDebouncedCallback';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { outingPlanningService } from '../services/outingPlanningService';
import { useOutingPlanningStore } from '../store/useOutingPlanningStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { DayPlanning, MoveDirection, PlanningChanges } from '../types/planning';
import { DayKey, OutingMember } from '../types/scheduling';
import { attendingMembers, memberSlotsByDay, slotsToPayload } from '../utils/availabilityUtils';
import { outingRights } from '../utils/outingRightsUtils';
import {
  buildDayPlanning,
  canPlanDay,
  defaultPlanningDay,
  DEFAULT_TRAVEL_MIN,
  planningDays,
} from '../utils/planningUtils';
import {
  appendActivity,
  changeStepDuration,
  moveStep,
  suggestPlanning,
} from '../utils/scheduleUtils';
import { useOutingScheduling } from './useOutingScheduling';

export interface UseOutingPlanningResult {
  outing: OutingRow | null;
  days: DayKey[];
  selectedDay: DayKey | null;
  selectDay: (day: DayKey) => void;
  planning: DayPlanning | null;
  members: OutingMember[];
  travelMin: number;
  setTravelMin: (minutes: number) => void;
  /** The hours, the order and the durations of the selected day can be changed by the user. */
  canEdit: boolean;
  /** Attendees (organizer, accepted, « peut-être ») can change their own slots of a candidate day. */
  canSetMyAvailability: boolean;
  /** The current user's slots on the selected day, none when they gave none. */
  mySlots: TimeRange[];
  isReady: boolean;
  isSaving: boolean;
  loadFailed: boolean;
  suggest: () => Promise<void>;
  move: (stepId: string, direction: MoveDirection) => Promise<void>;
  setDuration: (stepId: string, durationMin: number) => Promise<void>;
  place: (activityId: string) => Promise<void>;
  saveMyAvailability: (slots: TimeRange[]) => Promise<boolean>;
}

const NO_STEPS: PlannedOutingRow[] = [];
const NO_SLOTS: TimeRange[] = [];

/**
 * Planning of an outing's day: steps, retained activities and everyone's
 * availability, all kept live through realtime subscriptions.
 */
export const useOutingPlanning = (outingId: string | undefined): UseOutingPlanningResult => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { outing, scheduling, error: schedulingError } = useOutingScheduling(outingId);
  const steps = useOutingPlanningStore((state) =>
    outingId ? state.stepsByOutingId[outingId] : undefined,
  );
  const isSavingPlanning = useOutingPlanningStore((state) => state.isSaving);
  const isSavingSlots = useOutingSchedulingStore((state) => state.isSubmitting);
  const saveMySlots = useOutingSchedulingStore((state) => state.saveMySlots);
  const planningError = useOutingPlanningStore((state) => state.error);
  const activities = useOutingPlanningStore((state) =>
    outingId ? state.activitiesByOutingId[outingId] : undefined,
  );
  const [pickedDay, setPickedDay] = useState<DayKey | null>(null);
  const [travelMin, setTravelMin] = useState(DEFAULT_TRAVEL_MIN);

  const reload = useCallback(() => {
    if (!outingId) return;
    const planningStore = useOutingPlanningStore.getState();
    void planningStore.fetchSteps(outingId);
    void planningStore.fetchActivities(outingId);
  }, [outingId]);
  const { run: reloadSoon } = useDebouncedCallback(reload);

  useEffect(() => {
    if (!outingId) return undefined;
    reload();
    return outingPlanningService.subscribeToPlanning(outingId, reloadSoon);
  }, [outingId, reload, reloadSoon]);

  const members = useMemo(() => scheduling?.members ?? [], [scheduling]);
  const days = useMemo(
    () => planningDays(scheduling?.days ?? [], steps ?? NO_STEPS),
    [scheduling, steps],
  );
  const selectedDay =
    pickedDay && days.includes(pickedDay)
      ? pickedDay
      : defaultPlanningDay(days, outing?.start_date ?? null);

  const startDate = outing?.start_date ?? null;
  const planning = useMemo(() => {
    if (!selectedDay || !scheduling || !steps) return null;
    return buildDayPlanning(
      selectedDay,
      steps,
      activities ?? [],
      scheduling.availabilities,
      scheduling.members,
      startDate,
    );
  }, [selectedDay, scheduling, steps, activities, startDate]);

  const canEdit =
    !!outing &&
    !!selectedDay &&
    canPlanDay(outing, outingRights(outing, members, userId), selectedDay);
  const canSetMyAvailability =
    !!userId &&
    !!selectedDay &&
    !!scheduling?.days.includes(selectedDay) &&
    attendingMembers(members).some((m) => m.userId === userId);
  const myDaySlots = useMemo(
    () => (scheduling && userId ? memberSlotsByDay(scheduling.availabilities, userId) : {}),
    [scheduling, userId],
  );

  const apply = useCallback(
    async (changes: PlanningChanges | null, failure: string) => {
      if (!outingId || !changes) return;
      try {
        await useOutingPlanningStore.getState().applyChanges(outingId, changes);
      } catch {
        toast.error(failure, { title: 'Erreur' });
      }
    },
    [outingId],
  );

  /** During the outing, nothing is moved into the past. */
  const isLive = outing?.status === 'ongoing';
  const liveNow = useCallback(() => (isLive ? new Date() : null), [isLive]);

  const suggest = useCallback(async () => {
    if (!planning) return;
    await apply(
      suggestPlanning(planning, travelMin, liveNow()),
      'Impossible d’appliquer la suggestion.',
    );
  }, [planning, travelMin, liveNow, apply]);

  const move = useCallback(
    async (stepId: string, direction: MoveDirection) => {
      if (!planning) return;
      await apply(
        moveStep(planning, stepId, direction, travelMin, liveNow()),
        'Impossible de déplacer l’étape.',
      );
    },
    [planning, travelMin, liveNow, apply],
  );

  const setDuration = useCallback(
    async (stepId: string, durationMin: number) => {
      if (!planning) return;
      await apply(
        changeStepDuration(planning, stepId, durationMin, travelMin, liveNow()),
        'Impossible de modifier la durée.',
      );
    },
    [planning, travelMin, liveNow, apply],
  );

  const place = useCallback(
    async (activityId: string) => {
      if (!planning) return;
      await apply(
        {
          reschedule: [],
          placements: [appendActivity(planning, activityId, travelMin, liveNow())],
        },
        'Impossible de placer cette activité.',
      );
    },
    [planning, travelMin, liveNow, apply],
  );

  const saveMyAvailability = useCallback(
    async (slots: TimeRange[]) => {
      if (!outing || !selectedDay) return false;
      const changed = { ...myDaySlots, [selectedDay]: slots };
      try {
        await saveMySlots(outing, slotsToPayload(Object.keys(changed), changed));
        toast.success('Tes horaires sont enregistrés.');
        return true;
      } catch {
        toast.error('Impossible d’enregistrer tes horaires.', { title: 'Erreur' });
        return false;
      }
    },
    [outing, selectedDay, myDaySlots, saveMySlots],
  );

  return {
    outing,
    days,
    selectedDay,
    selectDay: setPickedDay,
    planning,
    members,
    travelMin,
    setTravelMin,
    canEdit,
    canSetMyAvailability,
    mySlots: (selectedDay && myDaySlots[selectedDay]) || NO_SLOTS,
    isReady: !!outing && !!scheduling && !!steps,
    isSaving: isSavingPlanning || isSavingSlots,
    loadFailed: (!steps && !!planningError) || (!scheduling && !!schedulingError),
    suggest,
    move,
    setDuration,
    place,
    saveMyAvailability,
  };
};
