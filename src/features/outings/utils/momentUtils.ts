import { TimeRange } from '@/shared/components';
import { DayMoment } from '../types/creation';
import { DayKey } from '../types/scheduling';
import { dayKeyToDate, DEFAULT_TIME_RANGE } from './availabilityUtils';

/** Moments in the order of the day, with the slot each one stands for (no gap between them). */
export const DAY_MOMENTS: ReadonlyArray<{ value: DayMoment; label: string; range: TimeRange }> = [
  { value: 'morning', label: 'Matin', range: { start: '09:00', end: '12:00' } },
  { value: 'afternoon', label: 'Aprem', range: { start: '12:00', end: '18:00' } },
  { value: 'evening', label: 'Soir', range: DEFAULT_TIME_RANGE },
];

const DEFAULT_OUTING_TITLE = 'Sortie entre amis';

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

/**
 * Slot covering the moments. Without any, the default evening slot: the start of the slot becomes
 * the time of the outing when the day is chosen, so « any time » must not mean 9 in the morning.
 */
export const momentsToRange = (moments: ReadonlyArray<DayMoment>): TimeRange => {
  const covered = DAY_MOMENTS.filter(({ value }) => moments.includes(value));
  if (covered.length === 0) return DEFAULT_TIME_RANGE;
  return { start: covered[0].range.start, end: covered[covered.length - 1].range.end };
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

/** Name proposed for the outing: « Samedi soir » for a single day, else a general one. */
export const suggestOutingTitle = (
  days: ReadonlyArray<DayKey>,
  momentsByDay: Record<DayKey, DayMoment[]>,
): string => {
  if (days.length !== 1) return DEFAULT_OUTING_TITLE;
  const weekday = dayKeyToDate(days[0]).toLocaleDateString('fr-FR', { weekday: 'long' });
  const moments = momentsByDay[days[0]] ?? [];
  const suffix = moments.length === 1 ? ` ${formatMoments(moments).toLowerCase()}` : '';
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}${suffix}`;
};
