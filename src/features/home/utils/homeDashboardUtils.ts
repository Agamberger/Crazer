import { UNDATED_OUTING_LABEL } from '@/shared/constants/outings';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { isActiveOuting, isForgottenOuting, isKeptStep } from '@/shared/utils/outingUtils';
import { OutingInvitation } from '@/features/outings/types/scheduling';
import { getNextOuting } from './homeUtils';

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
/** A step without duration is counted as one hour. */
const DEFAULT_STEP_DURATION_MIN = 60;

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const toTime = (value: string | null): number | null => {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
};

const startOfDay = (date: Date): number =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** « Jeudi 22 octobre », the date line of the home header. */
export const formatLongDate = (date: Date): string =>
  capitalize(date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));

/** « 21h30 », or « 21h » on the hour. */
export const formatClock = (date: Date): string => {
  const minutes = date.getMinutes();
  return `${date.getHours()}h${minutes === 0 ? '' : String(minutes).padStart(2, '0')}`;
};

/** Calendar days from the day of `now` to the day of `time` (negative in the past). */
const daysFrom = (time: number, now: Date): number =>
  Math.round((startOfDay(new Date(time)) - startOfDay(now)) / DAY_MS);

/** The date is on a day before the day of `now`. */
export const isBeforeToday = (value: string | null, now: Date = new Date()): boolean => {
  const time = toTime(value);
  return time !== null && daysFrom(time, now) < 0;
};

/**
 * « Il y a 3 jours », « Hier », « Aujourd'hui », « Demain » or « Dans 3 jours »
 * (calendar days, not 24 h blocks).
 */
export const formatRelativeDay = (value: string, now: Date = new Date()): string => {
  const time = toTime(value);
  if (time === null) return '';
  const days = daysFrom(time, now);
  if (days < -1) return `Il y a ${-days} jours`;
  if (days === -1) return 'Hier';
  if (days === 0) return "Aujourd'hui";
  if (days === 1) return 'Demain';
  return `Dans ${days} jours`;
};

/** « SAM » and « 25 » for the date tile of a row; `null` for an outing without date. */
export const getDateTile = (value: string | null): { weekday: string; day: string } | null => {
  const time = toTime(value);
  if (time === null) return null;
  const date = new Date(time);
  return {
    weekday: date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '').toUpperCase(),
    day: String(date.getDate()),
  };
};

/**
 * The outing to put forward: the one in progress, else the next one (see `getNextOuting`).
 * One started long ago that nobody finished is ignored.
 */
export const getFeaturedOuting = (
  outings: OutingRow[],
  now: Date = new Date(),
): OutingRow | null => {
  const current = outings.filter((outing) => !isForgottenOuting(outing, now));
  return current.find((o) => o.status === 'ongoing') ?? getNextOuting(current, now);
};

/** Where an outing stands: which step is happening now (or comes next). */
export interface OutingProgress {
  /** The outing is happening (a step is in progress, or its status says so). */
  isLive: boolean;
  /** Number of steps (cancelled and skipped ones excluded). */
  stepCount: number;
  /** 1-based rank of `step`, `0` when there is none. */
  stepNumber: number;
  /** The step in progress or, failing that, the next one. */
  step: PlannedOutingRow | null;
  /** The step is in progress right now (otherwise it is the next one). */
  stepIsCurrent: boolean;
  /** End of `step`; `null` when the group stays longer than planned. */
  endsAt: Date | null;
}

const stepEnd = (step: PlannedOutingRow): number =>
  new Date(step.scheduled_for).getTime() +
  (step.duration_min ?? DEFAULT_STEP_DURATION_MIN) * MINUTE_MS;

/** Computes the progress of an outing from its steps (cancelled and skipped steps are ignored). */
export const getOutingProgress = (
  outing: OutingRow,
  steps: ReadonlyArray<PlannedOutingRow>,
  now: Date = new Date(),
): OutingProgress => {
  const ordered = steps
    .filter((step) => isKeptStep(step) && toTime(step.scheduled_for) !== null)
    .sort((a, b) => new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime());
  const nowTime = now.getTime();

  // Started from its page, the outing goes at the pace of the group, not of the clock.
  const isFollowed = outing.status === 'ongoing' && ordered.some((step) => step.started_at);
  const currentIndex = ordered.findIndex((step) =>
    isFollowed
      ? step.started_at && !step.finished_at
      : new Date(step.scheduled_for).getTime() <= nowTime && nowTime < stepEnd(step),
  );
  const nextIndex = ordered.findIndex((step) =>
    isFollowed ? !step.started_at : new Date(step.scheduled_for).getTime() > nowTime,
  );
  const index = currentIndex >= 0 ? currentIndex : nextIndex;
  const step = index >= 0 ? ordered[index] : null;
  /** The group stays longer than planned. */
  const isOvertime = isFollowed && currentIndex >= 0 && step !== null && stepEnd(step) < nowTime;

  return {
    isLive: currentIndex >= 0 || outing.status === 'ongoing',
    stepCount: ordered.length,
    stepNumber: index >= 0 ? index + 1 : 0,
    step,
    stepIsCurrent: currentIndex >= 0,
    endsAt: step && !isOvertime ? new Date(stepEnd(step)) : null,
  };
};

/** Progress of a stat card. */
export interface HomeStat {
  value: number;
  total: number;
}

/** Outings of the month of `now` (cancelled ones excluded) and how many are already over. */
export const getMonthStat = (outings: OutingRow[], now: Date = new Date()): HomeStat => {
  const inMonth = outings.filter((outing) => {
    const time = toTime(outing.start_date);
    if (time === null || outing.status === 'cancelled') return false;
    const date = new Date(time);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  });
  const done = inMonth.filter(
    (outing) => outing.status === 'done' || new Date(outing.start_date as string) < now,
  );
  return { value: done.length, total: inMonth.length };
};

/** Active outings still without a date, out of all the active outings. */
export const getUnplannedStat = (outings: OutingRow[]): HomeStat => {
  const active = outings.filter(isActiveOuting);
  return { value: active.filter((o) => o.start_date === null).length, total: active.length };
};

/** A row of the « Sorties prévues » list: an outing, or an invitation to answer. */
export interface HomeAgendaEntry {
  outing: OutingRow;
  invitation: OutingInvitation | null;
  /** Second line of the row. */
  subtitle: string;
}

/** Description or status shown under an outing title. */
const outingSubtitle = (outing: OutingRow): string => {
  const time = toTime(outing.start_date);
  const clock = time === null ? UNDATED_OUTING_LABEL : formatClock(new Date(time));
  return [clock, outing.description?.trim()].filter(Boolean).join(' · ');
};

/**
 * The « Sorties prévues » list: the pending invitations (always all of them) and the upcoming
 * outings (the featured one excluded) filling the remaining rows, soonest first, those without
 * a date last.
 */
export const getHomeAgenda = (
  outings: OutingRow[],
  invitations: OutingInvitation[],
  now: Date = new Date(),
  excludeId?: string | null,
  limit = 5,
): HomeAgendaEntry[] => {
  const nowTime = now.getTime();
  const timeOf = (entry: HomeAgendaEntry): number =>
    toTime(entry.outing.start_date) ?? Number.POSITIVE_INFINITY;
  const bySoonest = (a: HomeAgendaEntry, b: HomeAgendaEntry): number => timeOf(a) - timeOf(b);

  const invitationEntries: HomeAgendaEntry[] = invitations.map((invitation) => ({
    outing: invitation.outing,
    invitation,
    subtitle: `Invité par ${invitation.invitedBy.name}`,
  }));
  const invitedIds = new Set(invitations.map((invitation) => invitation.outing.id));
  const outingEntries: HomeAgendaEntry[] = outings
    .filter((outing) => isActiveOuting(outing) && outing.id !== excludeId)
    .filter((outing) => !invitedIds.has(outing.id))
    .filter((outing) => {
      const time = toTime(outing.start_date);
      return time === null || time >= nowTime;
    })
    .map((outing) => ({ outing, invitation: null, subtitle: outingSubtitle(outing) }))
    .sort(bySoonest)
    .slice(0, Math.max(0, limit - invitationEntries.length));

  return [...invitationEntries, ...outingEntries].sort(bySoonest);
};
