import { TicketPerson } from './creation';
import { DayKey } from './scheduling';

/** What tells an outing from another one in a list. */
export interface OutingSummary {
  /** What the group does, in order; its wishes while there is no programme. */
  themes: string[];
  /** Days still to choose from, in order. */
  proposedDays: DayKey[];
  /** Who comes, or maybe, besides the user. */
  coming: TicketPerson[];
  /** Number of guests who have not answered. */
  waitingCount: number;
}
