import { TimeRange } from '@/shared/components';
import { DayMoment, OutingWish } from '../types/creation';
import { DayKey } from '../types/scheduling';
import { dayKeyToDate, DEFAULT_TIME_RANGE, toDayKey } from './availabilityUtils';
import { mergeSlots } from './slotUtils';
import { minutesOfDate, toMinutes } from './timeUtils';

/** Moments in the order of the day, with the slot each one stands for (no gap between them). */
export const DAY_MOMENTS: ReadonlyArray<{ value: DayMoment; label: string; range: TimeRange }> = [
  { value: 'morning', label: 'Matin', range: { start: '09:00', end: '12:00' } },
  { value: 'afternoon', label: 'Aprem', range: { start: '12:00', end: '18:00' } },
  { value: 'evening', label: 'Soir', range: DEFAULT_TIME_RANGE },
];

export const MAX_OUTING_TITLE_LENGTH = 80;
const DEFAULT_OUTING_TITLE = 'Sortie entre amis';
const WEEKEND_OUTING_TITLE = 'Week-end entre amis';

const indexOfMoment = (moment: DayMoment): number =>
  DAY_MOMENTS.findIndex(({ value }) => value === moment);

/** Adds or removes a moment of a day; the others stay as they are. */
export const toggleMoment = (moments: ReadonlyArray<DayMoment>, moment: DayMoment): DayMoment[] =>
  DAY_MOMENTS.map(({ value }) => value).filter(
    (value) => moments.includes(value) !== (value === moment),
  );

/** Whether a moment is over and can no longer be proposed. */
export const isMomentPast = (day: DayKey, moment: DayMoment, now: Date): boolean => {
  const today = toDayKey(now);
  if (day !== today) return day < today;
  const { end } = DAY_MOMENTS[indexOfMoment(moment)].range;
  return minutesOfDate(now) >= toMinutes(end);
};

/** The moments still to come, or the evening when they are all over. */
export const upcomingMoments = (
  day: DayKey,
  moments: ReadonlyArray<DayMoment>,
  now: Date,
): DayMoment[] => {
  const upcoming = moments.filter((moment) => !isMomentPast(day, moment, now));
  return upcoming.length > 0 ? upcoming : ['evening'];
};

/**
 * Slots covering the moments, those that follow each other in one. Without any, the default
 * evening slot: the start of a slot becomes the time of the outing when the day is chosen, so
 * « any time » must not mean 9 in the morning.
 */
export const momentsToSlots = (moments: ReadonlyArray<DayMoment>): TimeRange[] => {
  const covered = DAY_MOMENTS.filter(({ value }) => moments.includes(value));
  return covered.length === 0
    ? [DEFAULT_TIME_RANGE]
    : mergeSlots(covered.map(({ range }) => range));
};

/** First moment of the day none of the slots goes through, `null` when there is none left. */
export const freeMomentRange = (slots: ReadonlyArray<TimeRange>): TimeRange | null =>
  DAY_MOMENTS.find(({ range }) =>
    slots.every(({ start, end }) => end <= range.start || start >= range.end),
  )?.range ?? null;

/** Moments a slot goes through; a slot outside of all of them takes the closest one. */
export const momentsOfRange = ({ start, end }: TimeRange): DayMoment[] => {
  const crossed = DAY_MOMENTS.filter(({ range }) => range.start < end && range.end > start);
  if (crossed.length > 0) return crossed.map(({ value }) => value);
  return [start < DAY_MOMENTS[0].range.start ? 'morning' : 'evening'];
};

/** Moments several slots go through, in the order of the day. */
export const momentsOfSlots = (slots: ReadonlyArray<TimeRange>): DayMoment[] => {
  const crossed = slots.flatMap(momentsOfRange);
  return DAY_MOMENTS.map(({ value }) => value).filter((value) => crossed.includes(value));
};

/** « Matin et aprem », « Toute la journée », or the default evening when there is none. */
export const formatMoments = (moments: ReadonlyArray<DayMoment>): string => {
  if (moments.length === 0) return 'Soir, à confirmer';
  if (moments.length === DAY_MOMENTS.length) return 'Toute la journée';
  const labels = DAY_MOMENTS.filter(({ value }) => moments.includes(value)).map(({ label }) =>
    label.toLowerCase(),
  );
  const text = labels.join(' et ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const isWeekend = (days: ReadonlyArray<DayKey>): boolean => {
  if (days.length !== 2) return false;
  const [saturday, sunday] = [...days].sort().map(dayKeyToDate);
  const dayAfter = new Date(saturday.getFullYear(), saturday.getMonth(), saturday.getDate() + 1);
  return saturday.getDay() === 6 && dayAfter.getTime() === sunday.getTime();
};

/**
 * Name proposed for the outing: « Samedi soir » for a single day, « Ciné samedi soir » with a
 * single wish, « Week-end entre amis » for a Saturday and its Sunday, else a general one.
 */
export const suggestOutingTitle = (
  days: ReadonlyArray<DayKey>,
  momentsByDay: Record<DayKey, DayMoment[]>,
  wishes: ReadonlyArray<OutingWish> = [],
): string => {
  if (isWeekend(days)) return WEEKEND_OUTING_TITLE;
  if (days.length !== 1) return DEFAULT_OUTING_TITLE;
  const weekday = dayKeyToDate(days[0]).toLocaleDateString('fr-FR', { weekday: 'long' });
  const moments = momentsByDay[days[0]] ?? [];
  const moment = moments.length === 1 ? ` ${formatMoments(moments).toLowerCase()}` : '';
  const day = `${weekday}${moment}`;
  const withWish = wishes.length === 1 ? `${wishes[0].title} ${day}` : day;
  const title = withWish.length <= MAX_OUTING_TITLE_LENGTH ? withWish : day;
  return title.charAt(0).toUpperCase() + title.slice(1);
};
