import { TimeRange } from '@/shared/components';
import { DayMoment } from './creation';
import { DayKey, OutingMember } from './scheduling';

/** A moment of a day. */
export interface MomentChoice {
  day: DayKey;
  moment: DayMoment;
}

/** A moment somebody can. */
export interface MomentVote extends MomentChoice {
  voters: OutingMember[];
  /** Hours all of them can within the moment, else the whole moment. */
  slot: TimeRange;
}

/** Parts of the ticket while the group prepares the outing. */
export type GroupTab = 'who' | 'when' | 'wishes';

/** The one main action of the moment, on the stub. */
export type GroupAction =
  | { kind: 'open'; tab: GroupTab }
  | { kind: 'takeAllDays' }
  | { kind: 'wantAllWishes' }
  | { kind: 'proposeDays' }
  | { kind: 'decideDay'; choice: MomentChoice }
  | { kind: 'addWish' }
  | { kind: 'pickWishes' }
  | { kind: 'decideWishes'; titles: ReadonlyArray<string> }
  | { kind: 'waitForPick'; tab: 'when' | 'wishes' }
  | { kind: 'wait' };
