import { OutingRow, PlannedOutingRow } from '@/shared/types';

const DAY_MS = 24 * 60 * 60_000;
/** Without an end date, holidays are given time to last. */
const HOLIDAYS_DAYS = 14;

/** Its date is so far in the past (a day, two weeks for holidays) that it cannot still go on. */
export const isLongPast = (
  outing: Pick<OutingRow, 'start_date' | 'outing_type'>,
  now: Date,
): boolean => {
  if (!outing.start_date) return false;
  const days = outing.outing_type === 'holidays' ? HOLIDAYS_DAYS : 1;
  return now.getTime() - new Date(outing.start_date).getTime() >= days * DAY_MS;
};

/**
 * Started long ago and never finished: no longer happening (same rule as
 * `assert_can_end_outing` in the database).
 */
export const isForgottenOuting = (
  outing: Pick<OutingRow, 'status' | 'start_date' | 'outing_type'>,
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
