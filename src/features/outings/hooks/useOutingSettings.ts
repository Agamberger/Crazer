import { useState } from 'react';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { useOutingsStore } from '../store/useOutingsStore';
import { OutingSettings } from '../types/outingRights';

export interface UseOutingSettingsResult {
  /** The settings, with the change being saved. */
  settings: OutingSettings;
  isSaving: boolean;
  /** Saves a setting at once; a failure is reported and puts it back. */
  change: (name: keyof OutingSettings, isOpen: boolean) => Promise<void>;
}

/** What the organizer opens to the guests of an outing. */
export const useOutingSettings = (
  outing: Pick<OutingRow, 'id'> & OutingSettings,
): UseOutingSettingsResult => {
  const updateOuting = useOutingsStore((state) => state.updateOuting);
  const [pending, setPending] = useState<Partial<OutingSettings> | null>(null);

  const change = async (name: keyof OutingSettings, isOpen: boolean) => {
    const changes: Partial<OutingSettings> = { [name]: isOpen };
    setPending(changes);
    const updated = await updateOuting(outing.id, changes);
    setPending(null);
    if (!updated) toast.error('Impossible d’enregistrer ce réglage.', { title: 'Erreur' });
  };

  return {
    settings: {
      guests_can_edit: outing.guests_can_edit,
      guests_can_choose_day: outing.guests_can_choose_day,
      guests_can_invite: outing.guests_can_invite,
      ...pending,
    },
    isSaving: pending !== null,
    change,
  };
};
