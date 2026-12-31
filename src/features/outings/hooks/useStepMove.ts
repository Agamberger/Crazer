import { useState } from 'react';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { outingPlanningService } from '../services/outingPlanningService';
import { useOutingPlanningStore } from '../store/useOutingPlanningStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { StepMove } from '../utils/stepMoveUtils';

export interface UseStepMoveResult {
  isSaving: boolean;
  /** Saves a new hour; resolves `true` once done, a failure is reported by a toast. */
  save: (move: StepMove) => Promise<boolean>;
}

/** Saves the new hour of a step, with everything it moves. */
export const useStepMove = (outing: Pick<OutingRow, 'id' | 'start_date'>): UseStepMoveResult => {
  const [isSaving, setIsSaving] = useState(false);

  /** The database moves the steps with the start of the outing, by the same rule. */
  const postpone = async (startDate: string) => {
    await outingPlanningService.postponeOuting(outing.id, startDate);
    await useOutingsStore.getState().refreshOuting(outing.id);
  };

  const save = async ({ schedules, startDate }: StepMove) => {
    const isPostponed =
      startDate !== null &&
      outing.start_date !== null &&
      new Date(startDate) > new Date(outing.start_date);
    setIsSaving(true);
    try {
      if (isPostponed) await postpone(startDate);
      else {
        await useOutingPlanningStore
          .getState()
          .applyChanges(outing.id, { reschedule: schedules, placements: [] });
      }
      return true;
    } catch {
      toast.error('Impossible de changer l’heure. Réessaie.', { title: 'Erreur' });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  return { isSaving, save };
};
