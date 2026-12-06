import { UNDATED_OUTING_LABEL } from '@/shared/constants/outings';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { OutingInvitation } from '@/features/outings/types/scheduling';
import { getNextOuting, isActiveOuting } from './homeUtils';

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

/** « Aujourd'hui », « Demain » or « Dans 3 jours » (calendar days, not 24 h blocks). */
export const formatRelativeDay = (value: string, now: Date = new Date()): string => {
  const time = toTime(value);
  if (time === null) return '';
  const days = Math.round((startOfDay(new Date(time)) - startOfDay(now)) / DAY_MS);
  if (days <= 0) return "Aujourd'hui";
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

/** The outing to put forward: the one in progress, else the next one (see `getNextOuting`). */
export const getFeaturedOuting = (outings: OutingRow[], now: Date = new Date()): OutingRow | null =>
  outings.find((o) => o.status === 'ongoing') ?? getNextOuting(outings, now);

/** Where an outing stands: which step is happening now (or comes next). */
export interface OutingProgress {
  /** The outing is happening (a step is in progress, or its status says so). */
  isLive: boolean;
  /** Number of steps (cancelled ones excluded). */
  stepCount: number;
  /** 1-based rank of `step`, `0` when there is none. */
  stepNumber: number;
  /** The step in progress or, failing that, the next one. */
  step: PlannedOutingRow | null;
  /** The step is in progress right now (otherwise it is the next one). */
  stepIsCurrent: boolean;
  /** End of `step`. */
  endsAt: Date | null;
}

const stepEnd = (step: PlannedOutingRow): number =>
  new Date(step.scheduled_for).getTime() +
  (step.duration_min ?? DEFAULT_STEP_DURATION_MIN) * MINUTE_MS;

/** Computes the progress of an outing from its steps (cancelled steps are ignored). */
export const getOutingProgress = (
  outing: OutingRow,
  steps: ReadonlyArray<PlannedOutingRow>,
  now: Date = new Date(),
): OutingProgress => {
  const ordered = steps
    .filter((step) => step.status !== 'cancelled' && toTime(step.scheduled_for) !== null)
    .sort((a, b) => new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime());
  const nowTime = now.getTime();

  const currentIndex = ordered.findIndex(
    (step) => new Date(step.scheduled_for).getTime() <= nowTime && nowTime < stepEnd(step),
  );
  const nextIndex = ordered.findIndex((step) => new Date(step.scheduled_for).getTime() > nowTime);
  const index = currentIndex >= 0 ? currentIndex : nextIndex;
  const step = index >= 0 ? ordered[index] : null;

  return {
    isLive: currentIndex >= 0 || outing.status === 'ongoing',
    stepCount: ordered.length,
    stepNumber: index >= 0 ? index + 1 : 0,
    step,
    stepIsCurrent: currentIndex >= 0,
    endsAt: step ? new Date(stepEnd(step)) : null,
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
  const clock =
    time === null
      ? UNDATED_OUTING_LABEL
      : new Date(time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return [clock, outing.description?.trim()].filter(Boolean).join(' · ');
};

/**
 * The « Sorties prévues » list: the pending invitations and the upcoming outings (the featured
 * one excluded), soonest first, those without a date last.
 */
export const getHomeAgenda = (
  outings: OutingRow[],
  invitations: OutingInvitation[],
  now: Date = new Date(),
  excludeId?: string | null,
  limit = 5,
): HomeAgendaEntry[] => {
  const nowTime = now.getTime();
  const entries: HomeAgendaEntry[] = [
    ...invitations.map((invitation) => ({
      outing: invitation.outing,
      invitation,
      subtitle: `Invité par ${invitation.organizerName}`,
    })),
    ...outings
      .filter((outing) => isActiveOuting(outing) && outing.id !== excludeId)
      .filter((outing) => {
        const time = toTime(outing.start_date);
        return time === null || time >= nowTime;
      })
      .map((outing) => ({ outing, invitation: null, subtitle: outingSubtitle(outing) })),
  ];
  const timeOf = (entry: HomeAgendaEntry): number =>
    toTime(entry.outing.start_date) ?? Number.POSITIVE_INFINITY;
  return entries.sort((a, b) => timeOf(a) - timeOf(b)).slice(0, limit);
};
