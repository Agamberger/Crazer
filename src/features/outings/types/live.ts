import { OutingMember } from './scheduling';

/** Where an attendee of an outing in progress is. */
export type PresenceStatus = 'on_the_way' | 'here' | 'left';

export interface OutingPresence {
  userId: string;
  status: PresenceStatus;
}

/** Attendees of an outing in progress, by where they are (`on_the_way` until they say more). */
export interface PresenceGroups {
  here: OutingMember[];
  onTheWay: OutingMember[];
  left: OutingMember[];
}
