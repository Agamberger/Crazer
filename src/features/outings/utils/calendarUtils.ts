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

const LAST_MINUTE_OF_DAY = { hours: 23, minutes: 59 };

/** Last minute (23:59) of the local day containing `date`. */
export const endOfDay = (date: Date): Date =>
  new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    LAST_MINUTE_OF_DAY.hours,
    LAST_MINUTE_OF_DAY.minutes,
  );

/**
 * Turns the outings into agenda events. Outings without a date (nothing to place) and cancelled
 * ones (not planned any more) are left out. A slot never runs past the end of its start day, so
 * a late outing stays on one day.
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
        end: new Date(
          Math.min(start.getTime() + OUTING_CALENDAR_DURATION_MS, endOfDay(start).getTime()),
        ),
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

const shiftMonthClampingDay = (date: Date, delta: number): Date => {
  const day = date.getDate();
  const shifted = new Date(date);
  shifted.setDate(1);
  shifted.setMonth(shifted.getMonth() + delta);
  const lastDayOfShiftedMonth = new Date(
    shifted.getFullYear(),
    shifted.getMonth() + 1,
    0,
  ).getDate();
  shifted.setDate(Math.min(day, lastDayOfShiftedMonth));
  return shifted;
};

/** Moves the shown date by one day, week or month (`delta` = -1 or 1); 31 Jan + 1 month = 28 Feb. */
export const shiftCalendarDate = (date: Date, mode: CalendarMode, delta: number): Date => {
  if (mode === 'month') return shiftMonthClampingDay(date, delta);
  const shifted = new Date(date);
  const daysPerStep = mode === 'week' ? 7 : 1;
  shifted.setDate(shifted.getDate() + daysPerStep * delta);
  return shifted;
};

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Monday of the week containing `date`. */
const startOfWeek = (date: Date): Date => {
  const monday = startOfDay(date);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
};

/** Whether both dates fall in the same day, week (Monday first) or month, depending on `mode`. */
export const isSamePeriod = (a: Date, b: Date, mode: CalendarMode): boolean => {
  if (mode === 'day') return isSameDay(a, b);
  if (mode === 'week') return isSameDay(startOfWeek(a), startOfWeek(b));
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
};

/** Title of the shown period: « Sam. 5 déc. 2026 », « 7 – 13 déc. 2026 », « Décembre 2026 ». */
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
    const crossesYear = first.getFullYear() !== last.getFullYear();
    const sameMonth = first.getMonth() === last.getMonth();
    const firstLabel = sameMonth ? `${first.getDate()}` : short(first);
    const firstYear = crossesYear ? ` ${first.getFullYear()}` : '';
    return `${firstLabel}${firstYear} – ${short(last)} ${last.getFullYear()}`;
  }
  return capitalize(date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
};
