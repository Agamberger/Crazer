import { TimeRange } from '@/shared/components';
import { DayMoment, OutingWish } from '../types/creation';
import { DayKey } from '../types/scheduling';
import { dayKeyToDate, DEFAULT_TIME_RANGE, toDayKey } from './availabilityUtils';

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

/**
 * Adds or removes a moment of a day. A member has a single slot per day in the database, so the
 * moments always follow each other: adding « Soir » to « Matin » also adds « Aprem », and
 * removing « Aprem » from the whole day keeps « Soir ».
 */
export const toggleMoment = (moments: ReadonlyArray<DayMoment>, moment: DayMoment): DayMoment[] => {
  const target = indexOfMoment(moment);
  const indexes = moments.map(indexOfMoment);
  if (!moments.includes(moment)) {
    const first = Math.min(target, ...indexes);
    const last = Math.max(target, ...indexes);
    return DAY_MOMENTS.slice(first, last + 1).map(({ value }) => value);
  }
  const isBetween = indexes.some((i) => i < target) && indexes.some((i) => i > target);
  return DAY_MOMENTS.map(({ value }) => value).filter(
    (value, i) => moments.includes(value) && (isBetween ? i > target : i !== target),
  );
};

/** Whether a moment is over and can no longer be proposed. */
export const isMomentPast = (day: DayKey, moment: DayMoment, now: Date): boolean => {
  const today = toDayKey(now);
  if (day !== today) return day < today;
  const { end } = DAY_MOMENTS[indexOfMoment(moment)].range;
  const [hours, minutes] = end.split(':').map(Number);
  return now.getHours() * 60 + now.getMinutes() >= hours * 60 + minutes;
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
 * Slot covering the moments. Without any, the default evening slot: the start of the slot becomes
 * the time of the outing when the day is chosen, so « any time » must not mean 9 in the morning.
 */
export const momentsToRange = (moments: ReadonlyArray<DayMoment>): TimeRange => {
  const covered = DAY_MOMENTS.filter(({ value }) => moments.includes(value));
  if (covered.length === 0) return DEFAULT_TIME_RANGE;
  return { start: covered[0].range.start, end: covered[covered.length - 1].range.end };
};

/** Moments a slot goes through; a slot outside of all of them takes the closest one. */
export const momentsOfRange = ({ start, end }: TimeRange): DayMoment[] => {
  const crossed = DAY_MOMENTS.filter(({ range }) => range.start < end && range.end > start);
  if (crossed.length > 0) return crossed.map(({ value }) => value);
  return [start < DAY_MOMENTS[0].range.start ? 'morning' : 'evening'];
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
