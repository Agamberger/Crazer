import { TimeRange } from '@/shared/components';

/** Local calendar day, formatted `YYYY-MM-DD`. */
export type DayKey = string;

/** State of the calendar access on this device. */
export type CalendarAccess = 'unsupported' | 'undetermined' | 'denied' | 'granted';

/** A calendar of the device (Apple, Google, Exchange…). */
export interface DeviceCalendarInfo {
  id: string;
  title: string;
  /** Account the calendar belongs to (« Gmail », « iCloud »…), when known. */
  accountName: string | null;
  color: string | null;
  isPrimary: boolean;
  /** `false` for read-only calendars (holidays, subscriptions…). */
  allowsModifications: boolean;
}

/** An event read from the device calendars. */
export interface DeviceEvent {
  id: string;
  calendarId: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  /** `false` when the event is marked « free » (it does not block the person). */
  isBusy: boolean;
}

/** Busy / free span of one day, in minutes since midnight. */
export interface MinuteInterval {
  start: number;
  end: number;
}

/** Slot suggested for one day from the device calendar. */
export interface DaySuggestion {
  day: DayKey;
  /** Best free slot of the day, `null` when the day is too busy. */
  slot: TimeRange | null;
  /** Events of the day that make the person busy, in chronological order. */
  busyEvents: DeviceEvent[];
}

/** What is needed to add an outing to a device calendar. */
export interface NewCalendarEvent {
  title: string;
  start: Date;
  end: Date;
  notes?: string;
  location?: string;
}
