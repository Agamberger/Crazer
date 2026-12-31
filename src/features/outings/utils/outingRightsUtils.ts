import { OutingRow } from '@/shared/types';
import { GuestRight, OutingRights, OutingSettings } from '../types/outingRights';
import { OutingMember } from '../types/scheduling';
import { attendingMembers } from './availabilityUtils';

/** Settings of a new outing: the defaults of the `outings` table. */
export const DEFAULT_OUTING_SETTINGS: OutingSettings = {
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
};

export const GUEST_RIGHTS: ReadonlyArray<GuestRight> = [
  {
    name: 'guests_can_edit',
    label: 'Modifier le programme',
    description: 'Les heures, le lieu gardé pour tous, retirer une étape.',
  },
  {
    name: 'guests_can_choose_day',
    label: 'Choisir le jour',
    description: 'Garder un jour pour tous, ou en changer.',
  },
  {
    name: 'guests_can_invite',
    label: 'Ajouter leurs amis',
    description: 'Ces amis verront le programme et ses adresses.',
  },
];

/** @returns the labels of what is open to the guests. */
export const openedRights = (settings: OutingSettings): string[] =>
  GUEST_RIGHTS.filter(({ name }) => settings[name]).map(({ label }) => label);

/** @returns the settings that differ from those of a new outing, `null` when none does. */
export const changedSettings = (settings: OutingSettings): Partial<OutingSettings> | null => {
  const changed = GUEST_RIGHTS.filter(
    ({ name }) => settings[name] !== DEFAULT_OUTING_SETTINGS[name],
  );
  return changed.length > 0
    ? Object.fromEntries(changed.map(({ name }) => [name, settings[name]]))
    : null;
};

const NO_RIGHTS: OutingRights = {
  canEdit: false,
  canChooseDay: false,
  canInvite: false,
  canRemind: false,
};

const ALL_RIGHTS: OutingRights = {
  canEdit: true,
  canChooseDay: true,
  canInvite: true,
  canRemind: true,
};

/**
 * What the user may do in an outing: everything for its organizer, what is open to the guests for
 * somebody who comes, nothing before they said yes. The database checks the same rules.
 */
export const outingRights = (
  outing: (Pick<OutingRow, 'created_by' | 'status'> & OutingSettings) | null,
  members: ReadonlyArray<OutingMember>,
  userId: string | null,
): OutingRights => {
  if (!outing || !userId) return NO_RIGHTS;
  if (outing.created_by === userId) return ALL_RIGHTS;
  if (!attendingMembers(members).some((member) => member.userId === userId)) return NO_RIGHTS;
  const isStillToCome = outing.status === 'draft' || outing.status === 'planned';
  return {
    canEdit: outing.guests_can_edit,
    canChooseDay: outing.guests_can_choose_day && isStillToCome,
    canInvite: outing.guests_can_invite,
    canRemind: true,
  };
};
