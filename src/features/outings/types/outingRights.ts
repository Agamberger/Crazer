import { OutingRow } from '@/shared/types';

/** What the organizer opens, or not, to the guests who come. */
export type OutingSettings = Pick<
  OutingRow,
  'guests_can_edit' | 'guests_can_choose_day' | 'guests_can_invite'
>;

/** What the user may do in an outing. */
export interface OutingRights {
  /** Changes the hours, keeps a place or wishes for everybody, removes steps. */
  canEdit: boolean;
  canChooseDay: boolean;
  /** Invites their own friends. */
  canInvite: boolean;
  /** Asks the guests for their answer. */
  canRemind: boolean;
}
