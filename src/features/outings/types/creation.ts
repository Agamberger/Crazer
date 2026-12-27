/** Part of a day a friend can be free. A day without moment gets the default evening slot. */
export type DayMoment = 'morning' | 'afternoon' | 'evening';

/** Something the organizer feels like doing: a general wish, or a saved place. */
export interface OutingWish {
  title: string;
  placeId: string | null;
}

/** Screens of the creation: two steps, then the invitation as the guests will get it. */
export type CreationStage = 'whoWhen' | 'wishes' | 'invitation';
