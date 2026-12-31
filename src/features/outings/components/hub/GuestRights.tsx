import React from 'react';
import { OutingRow } from '@/shared/types';
import { useOutingSettings } from '../../hooks/useOutingSettings';
import { GuestRightsFields } from './GuestRightsFields';

export interface GuestRightsProps {
  outing: OutingRow;
}

/** What the organizer lets the people who come change; each switch is saved at once. */
export const GuestRights: React.FC<GuestRightsProps> = ({ outing }) => {
  const { settings, isSaving, change } = useOutingSettings(outing);
  return (
    <GuestRightsFields
      settings={settings}
      disabled={isSaving}
      onChange={(name, isOpen) => void change(name, isOpen)}
    />
  );
};
