import { TimeRange } from '@/shared/components';
import { DayMoment, OutingWish } from '../types/creation';
import { DayKey } from '../types/scheduling';
import { dayKeyToDate, DEFAULT_TIME_RANGE, toDayKey } from './availabilityUtils';
import { intersectSlots, mergeSlots } from './slotUtils';
import { fromMinutes, minutesOfDate, toMinutes } from './timeUtils';

interface MomentOfDay {
  value: DayMoment;
  label: string;
  /** Slot it stands for when it is chosen (no gap between two moments). */
  range: TimeRange;
  /** All the hours that belong to it, however early or late: the three cover the whole day. */
  span: TimeRange;
}

/** Moments in the order of the day. */
export const DAY_MOMENTS: ReadonlyArray<MomentOfDay> = [
  {
    value: 'morning',
    label: 'Matin',
    range: { start: '09:00', end: '12:00' },
    span: { start: '00:00', end: '12:00' },
  },
  {
    value: 'afternoon',
    label: 'Aprem',
    range: { start: '12:00', end: '18:00' },
    span: { start: '12:00', end: '18:00' },
  },
  {
    value: 'evening',
    label: 'Soir',
    range: DEFAULT_TIME_RANGE,
    span: { start: '18:00', end: '24:00' },
  },
];

export const MAX_OUTING_TITLE_LENGTH = 80;
const DEFAULT_OUTING_TITLE = 'Sortie entre amis';
const WEEKEND_OUTING_TITLE = 'Week-end entre amis';

const momentOfDay = (moment: DayMoment): MomentOfDay =>
  DAY_MOMENTS[DAY_MOMENTS.findIndex(({ value }) => value === moment)];

/** « soir », inside a sentence. */
export const momentName = (moment: DayMoment): string => momentOfDay(moment).label.toLowerCase();

/** Slot a moment stands for. */
export const momentRange = (moment: DayMoment): TimeRange => momentOfDay(moment).range;

/** The moments of both lists, in the order of the day. */
export const mergeMoments = (
  first: ReadonlyArray<DayMoment>,
  second: ReadonlyArray<DayMoment>,
): DayMoment[] =>
  DAY_MOMENTS.map(({ value }) => value).filter(
    (value) => first.includes(value) || second.includes(value),
  );

/** Adds or removes a moment of a day; the others stay as they are. */
export const toggleMoment = (moments: ReadonlyArray<DayMoment>, moment: DayMoment): DayMoment[] =>
  DAY_MOMENTS.map(({ value }) => value).filter(
    (value) => moments.includes(value) !== (value === moment),
  );

/** Whether a moment is over and can no longer be proposed. */
export const isMomentPast = (day: DayKey, moment: DayMoment, now: Date): boolean => {
  const today = toDayKey(now);
  if (day !== today) return day < today;
  const { end } = momentRange(moment);
  return minutesOfDate(now) >= toMinutes(end);
};

/** The three moments of a day are over. */
export const isDayOver = (day: DayKey, now: Date): boolean => isMomentPast(day, 'evening', now);

/** The days that can still be chosen. */
export const upcomingDays = (days: ReadonlyArray<DayKey>, now: Date): DayKey[] =>
  days.filter((day) => !isDayOver(day, now));

/** The moments still to come, else the evening; none when the day is over. */
export const upcomingMoments = (
  day: DayKey,
  moments: ReadonlyArray<DayMoment>,
  now: Date,
): DayMoment[] => {
  if (isDayOver(day, now)) return [];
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

/** Moments a slot goes through. */
export const momentsOfRange = ({ start, end }: TimeRange): DayMoment[] =>
  DAY_MOMENTS.filter(({ span }) => span.start < end && span.end > start).map(({ value }) => value);

/** Moment a time belongs to, however early or late. */
export const momentAt = (date: Date): DayMoment => {
  const time = fromMinutes(minutesOfDate(date));
  return DAY_MOMENTS[DAY_MOMENTS.findIndex(({ span }) => time < span.end)].value;
};

const QUARTER_MS = 15 * 60_000;
const LAST_TIME_OF_DAY = '23:59';

/** The beginning of an outing made for right away. */
export interface ImmediateStart {
  startDate: Date;
  day: DayKey;
  /** From the start to the end of that moment of the day. */
  slot: TimeRange;
}

/** An outing made for right away begins at the next quarter of an hour. */
export const startingNow = (now: Date): ImmediateStart => {
  const startDate = new Date(Math.ceil(now.getTime() / QUARTER_MS) * QUARTER_MS);
  const start = fromMinutes(minutesOfDate(startDate));
  const { end } = momentRange(momentAt(startDate));
  return {
    startDate,
    day: toDayKey(startDate),
    slot: { start, end: start < end ? end : LAST_TIME_OF_DAY },
  };
};

/** Part of the slots that belongs to a moment. */
export const clipToMoment = (slots: ReadonlyArray<TimeRange>, moment: DayMoment): TimeRange[] =>
  intersectSlots([slots, [momentOfDay(moment).span]]);

/** The slots without the hours that belong to a moment. */
export const withoutMoment = (slots: ReadonlyArray<TimeRange>, moment: DayMoment): TimeRange[] =>
  mergeSlots(
    DAY_MOMENTS.filter(({ value }) => value !== moment).flatMap(({ value }) =>
      clipToMoment(slots, value),
    ),
  );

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
