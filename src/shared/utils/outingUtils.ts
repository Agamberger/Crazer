import { OutingRow } from '@/shared/types';

const DAY_MS = 24 * 60 * 60_000;
/** Without an end date, holidays are given time to last. */
const HOLIDAYS_DAYS = 14;

/**
 * Started long ago and never finished: no longer happening (same rule as
 * `assert_can_end_outing` in the database).
 */
export const isForgottenOuting = (
  outing: Pick<OutingRow, 'status' | 'start_date' | 'outing_type'>,
  now: Date,
): boolean => {
  if (outing.status !== 'ongoing' || !outing.start_date) return false;
  const days = outing.outing_type === 'holidays' ? HOLIDAYS_DAYS : 1;
  return now.getTime() - new Date(outing.start_date).getTime() >= days * DAY_MS;
};
