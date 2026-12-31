import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { stepChoicesService } from '../services/stepChoicesService';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { useStepChoicesStore } from '../store/useStepChoicesStore';
import { ActivityResult } from '../types/activities';
import { OutingMember, OutingScheduling } from '../types/scheduling';
import { OutingPlace, ThreadStep } from '../types/thread';
import { attempt } from '../utils/attempt';
import { buildThreadSteps, NO_STEP_CHOICES } from '../utils/threadUtils';
import { isSameWish } from '../utils/wishUtils';
import { useActivityVotes } from './useActivityVotes';
import { useProgrammePlacement } from './useProgrammePlacement';

const NO_MEMBERS: OutingMember[] = [];

export interface UseOutingThreadResult {
  steps: ThreadStep[];
  /** Wishes not placed in the programme, most wanted first. */
  wishes: ActivityResult[];
  members: OutingMember[];
  places: OutingPlace[];
  isSaving: boolean;
  toggleWish: (activityId: string) => Promise<void>;
  /** « Ça me tente » on every wish. */
  wantAllWishes: () => Promise<boolean>;
  /** The actions below resolve `true` once saved; a failure is reported by a toast. */
  addWish: (title: string, placeId: string | null) => Promise<boolean>;
  addSteps: (activityIds: ReadonlyArray<string>) => Promise<boolean>;
  /** Adds a wish and places it at the end of the programme. */
  addNext: (title: string, placeId: string | null) => Promise<boolean>;
  removeStep: (stepId: string) => Promise<boolean>;
  proposeOption: (stepId: string, title: string, placeId: string | null) => Promise<boolean>;
  chooseOption: (optionId: string, chosen: boolean) => Promise<boolean>;
  /** Everybody at `optionId`, or one group per chosen option when `null`. */
  decideStep: (stepId: string, optionId: string | null) => Promise<boolean>;
  reopenStep: (stepId: string) => Promise<boolean>;
  /** The options could not be loaded (`reload` tries again). */
  hasFailed: boolean;
  reload: () => void;
  /** The steps once their places are known; `null` when these cannot be loaded (reported). */
  loadSteps: () => Promise<ThreadStep[] | null>;
}

/**
 * The thread of an outing: its wishes, then its steps with their options, kept live, and
 * everything the group does there.
 */
export const useOutingThread = (
  outing: OutingRow,
  scheduling: OutingScheduling | null,
  userId: string | null,
): UseOutingThreadResult => {
  const votes = useActivityVotes(outing.id);
  const placement = useProgrammePlacement(outing);
  const data = useStepChoicesStore((state) => state.choicesByOutingId[outing.id]);
  const hasFailed = useStepChoicesStore((state) => state.failedByOutingId[outing.id] ?? false);
  const isSavingChoice = useStepChoicesStore((state) => state.isSaving);
  const choices = useStepChoicesStore.getState;
  const [isAdding, setIsAdding] = useState(false);
  const isAddingRef = useRef(false);
  const pool = useActivityVotesStore((state) => state.activitiesByOutingId[outing.id]);

  // A wish or a step added elsewhere may bring a new place: loaded again with the pool.
  useEffect(() => {
    void choices().fetchStepChoices(outing.id);
  }, [outing.id, pool, choices]);

  useEffect(
    () =>
      stepChoicesService.subscribeToSteps(outing.id, () => {
        void choices().fetchStepChoices(outing.id);
        void useOutingsStore.getState().refreshOuting(outing.id);
      }),
    [outing.id, choices],
  );

  const members = scheduling?.members ?? NO_MEMBERS;
  const steps = useMemo(
    () => buildThreadSteps(placement.steps, data ?? NO_STEP_CHOICES, members, userId),
    [placement.steps, data, members, userId],
  );

  const wantAllWishes = async () => {
    if (!userId) return false;
    const missing = votes.pool.filter(({ myVote }) => myVote !== 'accepted');
    return attempt(async () => {
      for (const { activity } of missing) {
        await useActivityVotesStore.getState().vote(outing.id, activity.id, userId, 'accepted');
      }
    }, 'Impossible d’enregistrer toutes tes envies.');
  };

  /** One addition at a time: a second tap before the first one is saved does nothing. */
  const once = async (action: () => Promise<boolean>): Promise<boolean> => {
    if (isAddingRef.current) return false;
    isAddingRef.current = true;
    setIsAdding(true);
    try {
      return await action();
    } finally {
      isAddingRef.current = false;
      setIsAdding(false);
    }
  };

  /** A wish the group already has, at the same place. */
  const findWish = (title: string, placeId: string | null) =>
    votes.pool.find(
      ({ activity }) =>
        isSameWish(activity.title, title) && (activity.place?.id ?? null) === placeId,
    );

  /** Adds a wish; resolves with its id, `null` when it failed (reported). */
  const insertWish = async (title: string, placeId: string | null): Promise<string | null> => {
    if (!userId) return null;
    const store = useActivityVotesStore.getState();
    const { addedIds } = await store.proposeWishes(outing.id, userId, [{ title, placeId }]);
    if (addedIds.length > 0) return addedIds[0];
    toast.error('Impossible d’ajouter cette envie.', { title: 'Erreur' });
    return null;
  };

  const loadSteps = async () => {
    const isUpToDate = () => choices().failedByOutingId[outing.id] === false;
    if (!isUpToDate()) await choices().fetchStepChoices(outing.id);
    const loaded = choices().choicesByOutingId[outing.id];
    if (isUpToDate() && loaded) return buildThreadSteps(placement.steps, loaded, members, userId);
    toast.error('Impossible de reprendre les lieux. Vérifie ta connexion, puis réessaie.', {
      title: 'Erreur',
    });
    return null;
  };

  const addWish = async (title: string, placeId: string | null) => {
    if (!userId) return false;
    const known = findWish(title, placeId);
    if (known) {
      if (known.myVote === 'accepted') return true;
      return attempt(
        () =>
          useActivityVotesStore.getState().vote(outing.id, known.activity.id, userId, 'accepted'),
        'Impossible d’enregistrer ton vote.',
      );
    }
    return (await insertWish(title, placeId)) !== null;
  };

  const addSteps = (activityIds: ReadonlyArray<string>) =>
    attempt(() => placement.placeAllAtEnd(activityIds), 'Impossible d’ajouter cette étape.');

  const addNext = async (title: string, placeId: string | null) => {
    const wanted =
      findWish(title, placeId) ??
      (placeId ? undefined : votes.pool.find(({ activity }) => isSameWish(activity.title, title)));
    if (wanted) return addSteps([wanted.activity.id]);
    const addedId = await insertWish(title, placeId);
    return addedId !== null && addSteps([addedId]);
  };

  return {
    steps,
    wishes: votes.pool,
    members,
    places: data?.places ?? NO_STEP_CHOICES.places,
    isSaving: isAdding || isSavingChoice || votes.isSaving,
    wantAllWishes: () => once(wantAllWishes),
    toggleWish: (activityId) => votes.toggleVote(activityId, 'accepted'),
    hasFailed,
    reload: () => void choices().fetchStepChoices(outing.id),
    loadSteps,
    addWish: (title, placeId) => once(() => addWish(title, placeId)),
    addSteps: (activityIds) => once(() => addSteps(activityIds)),
    addNext: (title, placeId) => once(() => addNext(title, placeId)),
    removeStep: (stepId) =>
      attempt(
        () => useOutingsStore.getState().deletePlannedOuting(stepId),
        'Impossible de retirer cette étape.',
      ),
    proposeOption: (stepId, title, placeId) =>
      attempt(
        () => choices().proposeOption(outing.id, stepId, title, placeId),
        'Impossible de proposer cette idée.',
      ),
    chooseOption: (optionId, chosen) =>
      attempt(
        () => choices().chooseOption(outing.id, optionId, chosen),
        'Impossible d’enregistrer ton choix.',
      ),
    decideStep: (stepId, optionId) =>
      attempt(
        () => choices().decideStep(outing.id, stepId, optionId),
        'Impossible d’enregistrer la décision.',
      ),
    reopenStep: (stepId) =>
      attempt(() => choices().reopenStep(outing.id, stepId), 'Impossible de rouvrir ce choix.'),
  };
};
