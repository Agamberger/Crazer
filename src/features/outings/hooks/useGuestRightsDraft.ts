import { useState } from 'react';
import { OutingSettings } from '../types/outingRights';
import { changedSettings, DEFAULT_OUTING_SETTINGS } from '../utils/outingRightsUtils';

export interface GuestRightsDraft {
  settings: OutingSettings;
  change: (name: keyof OutingSettings, isOpen: boolean) => void;
  /** What differs from a new outing, to save with it; `null` when nothing does. */
  changes: Partial<OutingSettings> | null;
}

/** What the guests of an outing being prepared may change; nothing is saved here. */
export const useGuestRightsDraft = (): GuestRightsDraft => {
  const [settings, setSettings] = useState<OutingSettings>(DEFAULT_OUTING_SETTINGS);
  return {
    settings,
    change: (name, isOpen) => setSettings((current) => ({ ...current, [name]: isOpen })),
    changes: changedSettings(settings),
  };
};
