import { useCallback, useEffect, useMemo } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/features/auth';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingAnswersStore } from '../store/useOutingAnswersStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { WhatSummary, WhenSummary } from '../types/hub';
import { DayRecap, OutingMember, OutingScheduling } from '../types/scheduling';
import { summarizeWhat, summarizeWhen } from '../utils/hubSummaryUtils';
import { useOutingScheduling } from './useOutingScheduling';

export interface UseOutingHubResult {
  outing: OutingRow | null;
  userId: string | null;
  isOrganizer: boolean;
  scheduling: OutingScheduling | null;
  recaps: DayRecap[];
  pendingCount: number;
  members: OutingMember[];
  when: WhenSummary;
  what: WhatSummary | null;
  isLoading: boolean;
  error: string | null;
  /** Renames the outing (organizer); resolves with `true` on success. */
  rename: (title: string) => Promise<boolean>;
  /** Saves the description of the outing (organizer; `null` clears it); resolves with `true` on success. */
  saveDescription: (description: string | null) => Promise<boolean>;
}

/**
 * Data of the outing hub: the outing, its members and the summary of each section, kept live
 * (scheduling through realtime, answers and activities reloaded each time the hub gets focus).
 * The outing is selected in the outings store (with its steps) each time the hub gets focus, so a
 * hub shown again on top of the stack takes the selection back; on unmount, the hub releases the
 * selection only if it still holds it.
 * @param outingId id of the outing shown by the hub.
 */
export const useOutingHub = (outingId: string): UseOutingHubResult => {
  const { user } = useAuth();
  const { outing, scheduling, recaps, pendingCount, isLoading, error } =
    useOutingScheduling(outingId);
  const updateOuting = useOutingsStore((state) => state.updateOuting);
  const selectOuting = useOutingsStore((state) => state.selectOuting);
  const fetchPlannedOutings = useOutingsStore((state) => state.fetchPlannedOutings);
  const answers = useOutingAnswersStore((state) => state.answersByOutingId[outingId]);
  const fetchAnswers = useOutingAnswersStore((state) => state.fetchAnswers);
  const activities = useActivityVotesStore((state) => state.activitiesByOutingId[outingId]);
  const fetchActivities = useActivityVotesStore((state) => state.fetchActivities);

  useEffect(
    () => () => {
      if (useOutingsStore.getState().selectedOutingId === outingId) selectOuting(null);
    },
    [outingId, selectOuting],
  );

  useFocusEffect(
    useCallback(() => {
      selectOuting(outingId);
      void fetchPlannedOutings(outingId);
      void fetchAnswers(outingId);
      void fetchActivities(outingId);
    }, [outingId, selectOuting, fetchPlannedOutings, fetchAnswers, fetchActivities]),
  );

  const members = useMemo(() => scheduling?.members ?? [], [scheduling]);
  const when = useMemo<WhenSummary>(
    () => (outing ? summarizeWhen(outing, recaps) : { kind: 'empty' }),
    [outing, recaps],
  );
  const steps = useOutingsStore((state) => state.plannedOutings);
  const what = useMemo(
    () =>
      outing
        ? summarizeWhat(
            outing,
            members,
            answers ?? [],
            activities ?? null,
            steps.filter((step) => step.outing_id === outing.id),
          )
        : null,
    [outing, members, answers, activities, steps],
  );

  const rename = useCallback(
    async (title: string) => {
      const trimmed = title.trim();
      if (!outing || !trimmed || trimmed === outing.title) return false;
      const updated = await updateOuting(outing.id, { title: trimmed });
      if (!updated) toast.error('Impossible de renommer la sortie.', { title: 'Erreur' });
      return updated !== null;
    },
    [outing, updateOuting],
  );

  const saveDescription = useCallback(
    async (description: string | null) => {
      if (!outing) return false;
      const updated = await updateOuting(outing.id, { description });
      if (!updated) toast.error('Impossible d’enregistrer la description.', { title: 'Erreur' });
      return updated !== null;
    },
    [outing, updateOuting],
  );

  return {
    outing,
    userId: user?.id ?? null,
    isOrganizer: !!user?.id && outing?.created_by === user.id,
    scheduling,
    recaps,
    pendingCount,
    members,
    when,
    what,
    isLoading: isLoading && !scheduling,
    error,
    rename,
    saveDescription,
  };
};
