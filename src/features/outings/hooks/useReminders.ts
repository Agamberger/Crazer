import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { getFirstName } from '@/shared/utils/nameUtils';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { OutingMember } from '../types/scheduling';
import { ReminderStatus, reminderStatus } from '../utils/reminderUtils';
import { useNow } from './useNow';

export interface UseRemindersResult {
  statusOf: (member: OutingMember) => ReminderStatus;
  /** Asks a guest for their answer; says whether it was sent. */
  remind: (member: OutingMember) => Promise<void>;
  isSending: boolean;
}

/**
 * Reminders the organizer sends to the guests who have not answered.
 * @param enabled follows the time only while the guests are on screen.
 */
export const useReminders = (
  outing: Pick<OutingRow, 'id' | 'created_by'>,
  enabled: boolean,
): UseRemindersResult => {
  const now = useNow(enabled);
  const remindGuest = useOutingSchedulingStore((state) => state.remindGuest);
  const isSending = useOutingSchedulingStore((state) => state.isSubmitting);

  const remind = async ({ userId, displayName }: OutingMember) => {
    const name = getFirstName(displayName);
    try {
      await remindGuest(outing, userId);
      toast.success(`Rappel envoyé à ${name}.`);
    } catch {
      toast.error(`Impossible d’envoyer un rappel à ${name}.`, { title: 'Erreur' });
    }
  };

  return { statusOf: (member) => reminderStatus(member, now), remind, isSending };
};
