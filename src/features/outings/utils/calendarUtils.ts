import type { ICalendarEventBase } from 'react-native-big-calendar';
import { OutingRow } from '@/shared/types';

/** Zoom levels of the agenda. */
export type CalendarMode = 'day' | 'week' | 'month';

/** An outing placed on the agenda. */
export interface OutingCalendarEvent extends ICalendarEventBase {
  outing: OutingRow;
}

/** An outing has no end date: it is drawn as a slot of this length. */
export const OUTING_CALENDAR_DURATION_MS = 2 * 60 * 60 * 1000;

/**
 * Turns the outings into agenda events. Outings without a date (nothing to place) and cancelled
 * ones (not planned any more) are left out.
 */
export const outingsToCalendarEvents = (outings: ReadonlyArray<OutingRow>): OutingCalendarEvent[] =>
  outings.flatMap((outing) => {
    if (!outing.start_date || outing.status === 'cancelled') return [];
    const start = new Date(outing.start_date);
    if (Number.isNaN(start.getTime())) return [];
    return [
      {
        title: outing.title,
        start,
        end: new Date(start.getTime() + OUTING_CALENDAR_DURATION_MS),
        outing,
      },
    ];
  });

/** Whether both dates fall on the same local calendar day. */
export const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Local midnight of the day containing `date`. */
export const startOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Moves the shown date by one day, week or month (`delta` = -1 or 1). */
export const shiftCalendarDate = (date: Date, mode: CalendarMode, delta: number): Date => {
  const next = new Date(date);
  if (mode === 'day') next.setDate(next.getDate() + delta);
  else if (mode === 'week') next.setDate(next.getDate() + 7 * delta);
  else {
    // Clamp to the last day of the target month (31 Jan + 1 month = 28 Feb, not 3 Mar).
    const day = next.getDate();
    next.setDate(1);
    next.setMonth(next.getMonth() + delta);
    next.setDate(Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
  }
  return next;
};

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Monday of the week containing `date`. */
const startOfWeek = (date: Date): Date => {
  const monday = startOfDay(date);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
};

/** Title of the shown period: « Sam. 5 déc. 2026 », « 30 nov. – 6 déc. 2026 », « Décembre 2026 ». */
export const formatCalendarTitle = (date: Date, mode: CalendarMode): string => {
  if (mode === 'day') {
    return capitalize(
      date.toLocaleDateString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    );
  }
  if (mode === 'week') {
    const first = startOfWeek(date);
    const last = new Date(first);
    last.setDate(first.getDate() + 6);
    const short = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    return `${short(first)} – ${short(last)} ${last.getFullYear()}`;
  }
  return capitalize(date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
};
