import { DayMoment, DayShortcut, ProposedTime } from '../types/creation';
import { MomentChoice } from '../types/groupTicket';
import { DayKey } from '../types/scheduling';
import { dayKeyToDate, toDayKey } from './availabilityUtils';
import { formatMoments, momentName, upcomingMoments } from './momentUtils';

const DAYS_PER_WEEK = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Weeks shown at once, and how many the arrows move by. */
export const WEEKS_PER_PAGE = 4;

/** Furthest week that can be proposed: about a year ahead. */
export const MAX_WEEK_OFFSET = 48;

const addDays = (date: Date, count: number): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Days since Monday, the first day of the week. */
const weekdayIndex = (date: Date): number => (date.getDay() + 6) % DAYS_PER_WEEK;

/**
 * Four weeks to choose days from, Monday first.
 * @param today the first page starts with its week, not with the first of the month.
 * @param weekOffset number of weeks to skip.
 */
export const buildWeeks = (today: Date, weekOffset: number): DayKey[][] => {
  const monday = addDays(today, weekOffset * DAYS_PER_WEEK - weekdayIndex(today));
  return Array.from({ length: WEEKS_PER_PAGE }, (_week, week) =>
    Array.from({ length: DAYS_PER_WEEK }, (_day, day) =>
      toDayKey(addDays(monday, week * DAYS_PER_WEEK + day)),
    ),
  );
};

/** Weeks to skip, page by page, to show a day; none for a day already over. */
export const weekOffsetOf = (today: Date, day: DayKey): number => {
  const monday = addDays(today, -weekdayIndex(today)).getTime();
  const weeks = Math.floor(
    Math.round((dayKeyToDate(day).getTime() - monday) / MS_PER_DAY) / DAYS_PER_WEEK,
  );
  const offset = Math.floor(weeks / WEEKS_PER_PAGE) * WEEKS_PER_PAGE;
  return Math.min(Math.max(offset, 0), MAX_WEEK_OFFSET);
};

/** « Janvier », or « Janvier et février » when the weeks cover two months. */
export const formatWeeksTitle = (weeks: ReadonlyArray<ReadonlyArray<DayKey>>): string => {
  const days = weeks.flat();
  const [first, last] = [days[0], days[days.length - 1]].map((day) =>
    dayKeyToDate(day).toLocaleDateString('fr-FR', { month: 'long' }),
  );
  return capitalize(first === last ? first : `${first} et ${last}`);
};

/** `YYYY-MM-DD` → « Samedi 9 janvier ». */
export const formatLongDay = (day: DayKey): string =>
  capitalize(
    dayKeyToDate(day).toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  );

/** « Maintenant », or every proposed day: « Samedi 9 janvier (aprem et soir) ». */
export const describeProposedTime = ({ days, momentsByDay, isNow }: ProposedTime): string[] =>
  isNow
    ? ['Maintenant']
    : days.map(
        (day) => `${formatLongDay(day)} (${formatMoments(momentsByDay[day]).toLowerCase()})`,
      );

/** « Vendredi 8 », when the month is already on screen. */
export const formatWeekdayName = (day: DayKey): string =>
  capitalize(dayKeyToDate(day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }));

/** « aujourd’hui », « demain », then « dans 3 jours ». */
export const formatDaysAhead = (day: DayKey, today: Date): string => {
  const start = dayKeyToDate(toDayKey(today)).getTime();
  const count = Math.round((dayKeyToDate(day).getTime() - start) / MS_PER_DAY);
  if (count === 0) return 'aujourd’hui';
  return count === 1 ? 'demain' : `dans ${count} jours`;
};

const formatWeekdayAndNumber = (date: Date): string =>
  date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });

/** `YYYY-MM-DD` → « Sam. 9 ». */
export const formatShortDay = (day: DayKey): string =>
  capitalize(formatWeekdayAndNumber(dayKeyToDate(day)));

const formatNumberAndMonth = (date: Date): string =>
  date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

const formatWeekend = (saturday: Date, sunday: Date): string =>
  saturday.getMonth() === sunday.getMonth()
    ? `${saturday.getDate()} et ${formatNumberAndMonth(sunday)}`
    : `${formatNumberAndMonth(saturday)} et ${formatNumberAndMonth(sunday)}`;

/** Moments of a shortcut that are still to come, without the days that are over. */
const momentsToCome = (
  wanted: ReadonlyArray<readonly [Date, ReadonlyArray<DayMoment>]>,
  now: Date,
): DayShortcut['moments'] =>
  Object.fromEntries(
    wanted
      .map(([date, moments]): [DayKey, DayMoment[]] => [
        toDayKey(date),
        upcomingMoments(toDayKey(date), moments, now),
      ])
      .filter(([, moments]) => moments.length > 0),
  );

/**
 * « Ce soir », « Demain soir » and « Ce week-end », with the days each one stands for.
 * @param now a shortcut whose moments are all over is left out.
 */
export const buildDayShortcuts = (now: Date): DayShortcut[] => {
  const tomorrow = addDays(now, 1);
  const sunday = addDays(now, DAYS_PER_WEEK - 1 - weekdayIndex(now));
  const saturday = addDays(sunday, -1);
  const weekend = momentsToCome(
    [
      [saturday, ['afternoon', 'evening']],
      [sunday, ['afternoon']],
    ],
    now,
  );
  const shortcuts: DayShortcut[] = [
    {
      id: 'tonight',
      label: 'Ce soir',
      detail: formatWeekdayAndNumber(now),
      moments: momentsToCome([[now, ['evening']]], now),
    },
    {
      id: 'tomorrow',
      label: 'Demain soir',
      detail: formatWeekdayAndNumber(tomorrow),
      moments: momentsToCome([[tomorrow, ['evening']]], now),
    },
    {
      id: 'weekend',
      label: 'Ce week-end',
      detail: weekend[toDayKey(saturday)]
        ? formatWeekend(saturday, sunday)
        : formatWeekdayAndNumber(sunday),
      moments: weekend,
    },
  ];
  return shortcuts.filter(({ moments }) => Object.keys(moments).length > 0);
};

/** Every day of the shortcut is proposed, with at least its moments. */
export const isShortcutSelected = (
  shortcut: DayShortcut,
  momentsByDay: Readonly<Record<DayKey, DayMoment[]>>,
): boolean =>
  Object.entries(shortcut.moments).every(([day, moments]) =>
    moments.every((moment) => momentsByDay[day]?.includes(moment)),
  );

const weekdayOf = (day: DayKey): string =>
  dayKeyToDate(day).toLocaleDateString('fr-FR', { weekday: 'long' });

/** « samedi », or « sam. 9 » when several of the proposed days are the same day of the week. */
export const nameDay = (day: DayKey, proposed: ReadonlyArray<DayKey>): string => {
  const isAmbiguous = proposed.some(
    (other) => other !== day && weekdayOf(other) === weekdayOf(day),
  );
  return isAmbiguous ? formatShortDay(day).toLowerCase() : weekdayOf(day);
};

/** « vendredi soir », or « ven. 8 soir » when several proposed days are the same weekday. */
export const nameChoice = (
  { day, moment }: MomentChoice,
  proposedDays: ReadonlyArray<DayKey>,
): string => `${nameDay(day, proposedDays)} ${momentName(moment)}`;

/** « Vendredi 8 janvier, soir ». */
export const spokenChoice = ({ day, moment }: MomentChoice): string =>
  `${formatLongDay(day)}, ${momentName(moment)}`;
