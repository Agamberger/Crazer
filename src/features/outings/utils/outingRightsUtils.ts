import { OutingRow } from '@/shared/types';
import { OutingRights, OutingSettings } from '../types/outingRights';
import { OutingMember } from '../types/scheduling';
import { attendingMembers } from './availabilityUtils';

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
