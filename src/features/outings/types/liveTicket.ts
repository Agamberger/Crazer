import { PresenceStatus } from './live';
import { ThreadStep } from './thread';

/** What the ticket shows on the day: where the group is, a step, or what could follow. */
export type LiveView = { kind: 'now' } | { kind: 'step'; stepId: string } | { kind: 'add' };

/**
 * When the ticket of the steps is seen: before a day is chosen, before that day, on the day, or
 * once the group has left.
 */
export type LiveStage = 'undated' | 'later' | 'today' | 'live';

/** The one thing to do next, on the stub. */
export type LiveAction =
  | { kind: 'chooseDay' }
  | { kind: 'vote'; item: ThreadStep }
  | { kind: 'wait' }
  | { kind: 'choosing' }
  | { kind: 'start' }
  | { kind: 'backToNow' }
  | { kind: 'goTo'; item: ThreadStep; isNext: boolean }
  | { kind: 'arrive'; stepId: string | undefined }
  | { kind: 'comeBack' }
  | { kind: 'leave' }
  | { kind: 'finish' };

/**
 * Who looks at the ticket: only the first two take part, an invitee has not said yes. What a guest
 * may change is not their role, but in the settings of the outing.
 */
export type LiveRole = 'organizer' | 'guest' | 'invitee';

/** What the user is expected to do with the places proposed for a step. */
export type ProposalTask = 'choose' | 'vote';

/** The steps of the day, seen from where the group is. */
export interface LiveProgress {
  current: ThreadStep | undefined;
  /** First step to come. */
  next: ThreadStep | undefined;
}

export interface LiveSituation extends LiveProgress {
  stage: LiveStage;
  steps: ReadonlyArray<ThreadStep>;
  view: LiveView['kind'];
  /** The step on screen, when the view is one. */
  viewed: ThreadStep | undefined;
  myStatus: PresenceStatus | null;
  canEnd: boolean;
}

/** Opens the change of the hour of a step, `undefined` when the user cannot change it. */
export type HourChange = (item: ThreadStep) => (() => void) | undefined;
