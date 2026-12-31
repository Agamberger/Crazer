import { DayKey } from './scheduling';

/** Part of a day a friend can be free. A day without moment gets the default evening slot. */
export type DayMoment = 'morning' | 'afternoon' | 'evening';

/** Something the organizer feels like doing: a general wish, or a saved place. */
export interface OutingWish {
  title: string;
  placeId: string | null;
}

/** Someone shown by their face on the ticket. */
export interface TicketPerson {
  id: string;
  name: string;
  avatarUrl: string | null;
}

/** Parts of the ticket filled in at the creation, each on its own page. */
export type CreationPart = 'who' | 'when' | 'wishes';

/** Pages of the creation, then the invitation as the guests will get it. */
export type CreationStage = CreationPart | 'invitation';

/** Loading of the friends to choose from. */
export type FriendsStatus = 'loading' | 'ready' | 'error';

/** One-tap proposal of one or several days. */
export interface DayShortcut {
  id: 'tonight' | 'tomorrow' | 'weekend';
  label: string;
  /** The dates it stands for (« ven. 8 »). */
  detail: string;
  moments: Record<DayKey, DayMoment[]>;
}

/** When a new outing could be. */
export interface ProposedTime {
  /** Proposed days, in order. */
  days: DayKey[];
  momentsByDay: Record<DayKey, DayMoment[]>;
  /** The outing is for right away: its day is the only one, and is already decided. */
  isNow: boolean;
}

/** What a new outing takes from a former one: who came, and what they did. */
export interface RepeatedOuting {
  friendIds: ReadonlyArray<string>;
  wishes: ReadonlyArray<OutingWish>;
}
