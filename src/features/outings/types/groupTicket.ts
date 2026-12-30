import { DayKey } from './scheduling';

/** Parts of the ticket while the group prepares the outing. */
export type GroupTab = 'who' | 'when' | 'wishes';

/** The one main action of the moment, on the stub. */
export type GroupAction =
  | { kind: 'open'; tab: GroupTab }
  | { kind: 'takeAllDays' }
  | { kind: 'wantAllWishes' }
  | { kind: 'proposeDays' }
  | { kind: 'decideDay'; day: DayKey; moment?: string }
  | { kind: 'addWish' }
  | { kind: 'pickWishes' }
  | { kind: 'decideWishes'; titles: ReadonlyArray<string> }
  | { kind: 'waitForPick'; tab: 'when' | 'wishes' }
  | { kind: 'wait' };
