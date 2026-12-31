import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/features/auth';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { OutingRights } from '../types/outingRights';
import { outingRights } from '../utils/outingRightsUtils';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingAnswersStore } from '../store/useOutingAnswersStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { DayRecap, OutingMember, OutingScheduling } from '../types/scheduling';
import { useOutingScheduling } from './useOutingScheduling';

export interface UseOutingHubResult {
  outing: OutingRow | null;
  userId: string | null;
  isOrganizer: boolean;
  /** What I may change, from the settings of the outing. */
  rights: OutingRights;
  scheduling: OutingScheduling | null;
  recaps: DayRecap[];
  pendingCount: number;
  members: OutingMember[];
  isLoading: boolean;
  /** The steps and the wishes were asked for, and came back (or failed). */
  hasLoadedProgramme: boolean;
  error: string | null;
  /** Loads everything again, after an error. */
  reload: () => Promise<void>;
  /** Renames the outing (organizer); resolves with `true` on success. */
  rename: (title: string) => Promise<boolean>;
}

/**
 * Data of the outing hub: the outing, its members and the recap of its days, kept live
 * (scheduling through realtime, answers and activities reloaded each time the hub gets focus).
 * The outing is selected in the outings store (with its steps) each time the hub gets focus, so a
 * hub shown again on top of the stack takes the selection back; on unmount, the hub releases the
 * selection only if it still holds it.
 * @param outingId id of the outing shown by the hub.
 */
export const useOutingHub = (outingId: string): UseOutingHubResult => {
  const { user } = useAuth();
  const {
    outing,
    scheduling,
    recaps,
    pendingCount,
    isLoading,
    error,
    refresh: refreshScheduling,
  } = useOutingScheduling(outingId);
  const updateOuting = useOutingsStore((state) => state.updateOuting);
  const selectOuting = useOutingsStore((state) => state.selectOuting);
  const fetchPlannedOutings = useOutingsStore((state) => state.fetchPlannedOutings);
  const refreshOuting = useOutingsStore((state) => state.refreshOuting);
  const [programmeLoadedFor, setProgrammeLoadedFor] = useState<string | null>(null);
  const fetchAnswers = useOutingAnswersStore((state) => state.fetchAnswers);
  const fetchActivities = useActivityVotesStore((state) => state.fetchActivities);

  useEffect(
    () => () => {
      if (useOutingsStore.getState().selectedOutingId === outingId) selectOuting(null);
    },
    [outingId, selectOuting],
  );

  const loadProgramme = useCallback(async () => {
    // The one known from the list may be old: a date chosen, or the outing started since.
    void refreshOuting(outingId);
    void fetchAnswers(outingId);
    await Promise.all([fetchPlannedOutings(outingId), fetchActivities(outingId)]);
    setProgrammeLoadedFor(outingId);
  }, [outingId, fetchPlannedOutings, refreshOuting, fetchAnswers, fetchActivities]);

  useFocusEffect(
    useCallback(() => {
      selectOuting(outingId);
      void loadProgramme();
    }, [outingId, selectOuting, loadProgramme]),
  );

  const reload = useCallback(async () => {
    setProgrammeLoadedFor(null);
    await Promise.all([refreshScheduling(), loadProgramme()]);
  }, [refreshScheduling, loadProgramme]);

  const members = useMemo(() => scheduling?.members ?? [], [scheduling]);

  const rights = useMemo(
    () => outingRights(outing, members, user?.id ?? null),
    [outing, members, user?.id],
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

  return {
    outing,
    userId: user?.id ?? null,
    isOrganizer: !!user?.id && outing?.created_by === user.id,
    rights,
    scheduling,
    recaps,
    pendingCount,
    members,
    isLoading: isLoading && !scheduling,
    hasLoadedProgramme: programmeLoadedFor === outingId,
    error,
    reload,
    rename,
  };
};
