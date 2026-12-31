import { useEffect, useMemo } from 'react';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { isForgottenOuting, isLongPast } from '@/shared/utils/outingUtils';
import { outingLiveService } from '../services/outingLiveService';
import { useOutingLiveStore } from '../store/useOutingLiveStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { OutingPresence, PresenceGroups, PresenceStatus } from '../types/live';
import { OutingMember } from '../types/scheduling';
import { canStartOuting, groupPresences } from '../utils/liveUtils';
import { useNow } from './useNow';

const NO_PRESENCES: OutingPresence[] = [];

export interface UseOutingLiveResult {
  /** The outing is in progress. */
  isLive: boolean;
  isOver: boolean;
  /** Planned for today and not started. */
  canStart: boolean;
  now: Date;
  presence: PresenceGroups;
  /** Where the user is, `null` when they do not take part. */
  myStatus: PresenceStatus | null;
  /** The organizer; any attendee once they went home, or forgot the outing. */
  canEnd: boolean;
  /** Finished recently (same period as a forgotten outing): the outing can go on after all. */
  canResume: boolean;
  isSaving: boolean;
  /** The actions below report their failure with a toast. */
  start: () => Promise<void>;
  goToStep: (stepId: string) => Promise<void>;
  delayStep: (stepId: string, minutes: number) => Promise<void>;
  /** `stepId`: the step the user says they are at. */
  setPresence: (status: PresenceStatus, stepId?: string) => Promise<void>;
  finish: () => Promise<void>;
  resume: () => Promise<void>;
}

/** The day of the outing: where the group is, and what moves it forward. */
export const useOutingLive = (
  outing: OutingRow,
  members: ReadonlyArray<OutingMember>,
  userId: string | null,
): UseOutingLiveResult => {
  const isLive = outing.status === 'ongoing';
  const isOver = outing.status === 'done';
  const now = useNow(!isOver && outing.status !== 'cancelled');
  const presences =
    useOutingLiveStore((state) => state.presencesByOutingId[outing.id]) ?? NO_PRESENCES;
  const isSaving = useOutingLiveStore((state) => state.isSaving);
  const canStart = canStartOuting(outing, now);

  useEffect(() => {
    if (!isLive && !isOver) return undefined;
    const load = () => void useOutingLiveStore.getState().fetchPresences(outing.id);
    load();
    return outingLiveService.subscribeToPresences(outing.id, load);
  }, [outing.id, isLive, isOver]);

  // A phone in a pocket misses live updates: caught up when the app comes back, and regularly.
  const isToday = isLive || canStart;
  useEffect(() => {
    if (!isToday) return;
    void useOutingsStore.getState().refreshOuting(outing.id);
    void useOutingLiveStore.getState().fetchPresences(outing.id);
  }, [outing.id, isToday, now]);

  const presence = useMemo(() => groupPresences(members, presences), [members, presences]);
  const isIn = (group: ReadonlyArray<OutingMember>, id: string | null) =>
    group.some((member) => member.userId === id);
  const myStatus: PresenceStatus | null = isIn(presence.here, userId)
    ? 'here'
    : isIn(presence.left, userId)
      ? 'left'
      : isIn(presence.onTheWay, userId)
        ? 'on_the_way'
        : null;

  const canEnd =
    outing.created_by === userId ||
    (myStatus !== null &&
      (isIn(presence.left, outing.created_by) || isForgottenOuting(outing, now)));

  const run = async (action: () => Promise<void>, failure: string) => {
    const store = useOutingLiveStore.getState();
    if (store.isSaving) return;
    try {
      await store.run(outing.id, action);
    } catch {
      toast.error(failure, { title: 'Erreur' });
    }
  };

  return {
    isLive,
    isOver,
    canStart,
    now,
    presence,
    myStatus,
    canEnd,
    // Ended by mistake before its day, it is not in progress for all that.
    canResume:
      canEnd &&
      !!outing.start_date &&
      new Date(outing.start_date) <= now &&
      !isLongPast(outing, now),
    isSaving,
    start: () => run(() => outingLiveService.start(outing.id), 'Impossible de lancer la sortie.'),
    goToStep: (stepId) =>
      run(() => outingLiveService.startStep(stepId), 'Impossible de passer à cette étape.'),
    delayStep: (stepId, minutes) =>
      run(() => outingLiveService.delayStep(stepId, minutes), 'Impossible de décaler cette étape.'),
    setPresence: (status, stepId) =>
      run(
        () =>
          stepId
            ? outingLiveService.setPresence(outing.id, status, stepId)
            : outingLiveService.setPresence(outing.id, status),
        'Impossible de prévenir le groupe.',
      ),
    finish: () => run(() => outingLiveService.finish(outing.id), 'Impossible de finir la sortie.'),
    resume: () =>
      run(() => outingLiveService.resume(outing.id), 'Impossible de reprendre la sortie.'),
  };
};
