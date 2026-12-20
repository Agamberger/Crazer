import { TimeRange } from '@/shared/components';
import { DaySuggestion, DayKey, DeviceEvent, MinuteInterval } from '../types';

const MINUTES_PER_DAY = 24 * 60;

/** Hours in which an outing can reasonably take place. */
export const OUTING_WINDOW: MinuteInterval = { start: 8 * 60, end: 23 * 60 };
/** Evening, the slot proposed first (same as the default availability of the outings). */
export const PREFERRED_WINDOW: MinuteInterval = { start: 18 * 60, end: 23 * 60 };
/** Shortest free window worth proposing. */
export const MIN_SLOT_MINUTES = 120;
/** A suggested slot never exceeds this length: the person trims it if they want. */
export const MAX_SLOT_MINUTES = 5 * 60;

const pad = (n: number): string => String(n).padStart(2, '0');

/** Minutes since midnight → `HH:mm`. */
export const minutesToTime = (minutes: number): string =>
  `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** `YYYY-MM-DD` → local Date at midnight. */
const dayStart = (day: DayKey): Date => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
};

const nextDay = (start: Date): Date =>
  new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);

/** Events that make the person busy: timed, not marked « free ». */
const isBlocking = (event: DeviceEvent): boolean => event.isBusy && !event.allDay;

/** Timed busy events that overlap the day, in chronological order. */
export const busyEventsForDay = (
  events: ReadonlyArray<DeviceEvent>,
  day: DayKey,
): DeviceEvent[] => {
  const from = dayStart(day);
  const to = nextDay(from);
  return events
    .filter((e) => isBlocking(e) && e.end > from && e.start < to)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
};

/** Busy spans of the day in minutes since midnight (events crossing midnight are clipped). */
export const busyIntervalsForDay = (
  events: ReadonlyArray<DeviceEvent>,
  day: DayKey,
): MinuteInterval[] => {
  const from = dayStart(day);
  const to = nextDay(from);
  return busyEventsForDay(events, day).map((e) => ({
    start: e.start <= from ? 0 : e.start.getHours() * 60 + e.start.getMinutes(),
    end: e.end >= to ? MINUTES_PER_DAY : e.end.getHours() * 60 + e.end.getMinutes(),
  }));
};

/** Sorts intervals and merges those that overlap or touch. */
export const mergeIntervals = (intervals: ReadonlyArray<MinuteInterval>): MinuteInterval[] =>
  [...intervals]
    .sort((a, b) => a.start - b.start)
    .reduce<MinuteInterval[]>((merged, interval) => {
      const last = merged[merged.length - 1];
      if (last && interval.start <= last.end) {
        last.end = Math.max(last.end, interval.end);
      } else {
        merged.push({ ...interval });
      }
      return merged;
    }, []);

/** Free spans left in `window` once the busy intervals are removed. */
const freeIntervals = (busy: ReadonlyArray<MinuteInterval>, window: MinuteInterval) => {
  const free: MinuteInterval[] = [];
  let cursor = window.start;
  for (const interval of mergeIntervals(busy)) {
    if (interval.end <= cursor) continue;
    if (interval.start >= window.end) break;
    if (interval.start > cursor) free.push({ start: cursor, end: interval.start });
    cursor = Math.max(cursor, interval.end);
  }
  if (cursor < window.end) free.push({ start: cursor, end: window.end });
  return free;
};

const overlap = (a: MinuteInterval, b: MinuteInterval): MinuteInterval => ({
  start: Math.max(a.start, b.start),
  end: Math.min(a.end, b.end),
});

const length = (interval: MinuteInterval): number => interval.end - interval.start;

const toTimeRange = (interval: MinuteInterval): TimeRange => ({
  start: minutesToTime(interval.start),
  end: minutesToTime(interval.end),
});

/**
 * Best slot of one day: the free part of the evening if it is long enough, else the longest
 * free window of the day (capped to `MAX_SLOT_MINUTES`). `null` when no window is long enough.
 */
export const suggestDaySlot = (busy: ReadonlyArray<MinuteInterval>): TimeRange | null => {
  const free = freeIntervals(busy, OUTING_WINDOW).filter((i) => length(i) >= MIN_SLOT_MINUTES);

  const evening = free
    .map((i) => overlap(i, PREFERRED_WINDOW))
    .filter((i) => length(i) >= MIN_SLOT_MINUTES)
    .sort((a, b) => length(b) - length(a) || a.start - b.start)[0];
  if (evening) return toTimeRange(evening);

  const longest = [...free].sort((a, b) => length(b) - length(a) || a.start - b.start)[0];
  if (!longest) return null;
  return toTimeRange({
    start: longest.start,
    end: Math.min(longest.end, longest.start + MAX_SLOT_MINUTES),
  });
};

/** One suggestion per day (sorted), computed from the device events. */
export const suggestSlots = (
  days: ReadonlyArray<DayKey>,
  events: ReadonlyArray<DeviceEvent>,
): DaySuggestion[] =>
  [...days].sort().map((day) => ({
    day,
    slot: suggestDaySlot(busyIntervalsForDay(events, day)),
    busyEvents: busyEventsForDay(events, day),
  }));

const toMinutes = (time: string): number =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Longer is better, and the part of the slot that falls in the evening counts double. */
const scoreSlot = (slot: TimeRange): number => {
  const interval = { start: toMinutes(slot.start), end: toMinutes(slot.end) };
  return length(interval) + 2 * Math.max(0, length(overlap(interval, PREFERRED_WINDOW)));
};

/** Best day: the longest free slot, evenings first; the earliest on a tie. `null` if none. */
export const pickBestDay = (suggestions: ReadonlyArray<DaySuggestion>): DayKey | null => {
  let best: { day: DayKey; score: number } | null = null;
  for (const { day, slot } of suggestions) {
    if (!slot) continue;
    const score = scoreSlot(slot);
    if (!best || score > best.score) best = { day, score };
  }
  return best ? best.day : null;
};

/** Busy events that overlap `[start, end)`. */
export const findConflicts = (
  events: ReadonlyArray<DeviceEvent>,
  start: Date,
  end: Date,
): DeviceEvent[] => events.filter((e) => isBlocking(e) && e.start < end && e.end > start);
