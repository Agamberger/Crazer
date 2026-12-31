import { OutingRow, PlannedOutingRow } from '@/shared/types';

const DAY_MS = 24 * 60 * 60_000;

/**
 * Nothing has been planned for a day: it cannot still go on (same rule as
 * `is_outing_long_past` in the database, which computes `lasts_until`).
 */
export const isLongPast = (
  { start_date, lasts_until }: Pick<OutingRow, 'start_date' | 'lasts_until'>,
  now: Date,
): boolean => {
  const lastMoment = lasts_until ?? start_date;
  return lastMoment !== null && now.getTime() - new Date(lastMoment).getTime() >= DAY_MS;
};

/** Neither done nor cancelled: it can still be answered and completed. */
export const isActiveOuting = ({ status }: Pick<OutingRow, 'status'>): boolean =>
  status !== 'done' && status !== 'cancelled';

/** Started long ago and never finished: no longer happening. */
export const isForgottenOuting = (
  outing: Pick<OutingRow, 'status' | 'start_date' | 'lasts_until'>,
  now: Date,
): boolean => outing.status === 'ongoing' && isLongPast(outing, now);

/** The group does this step: neither cancelled, nor skipped (unless it has begun all the same). */
export const isKeptStep = (step: Pick<PlannedOutingRow, 'status' | 'started_at'>): boolean =>
  step.status !== 'cancelled' && (step.status !== 'skipped' || !!step.started_at);

/** `date`, or now when it is past and the outing is in progress. */
export const notInThePast = (
  outing: Pick<OutingRow, 'status'>,
  date: Date,
  now: Date = new Date(),
): Date => (outing.status === 'ongoing' && date < now ? now : date);
