import { isActiveOuting, isForgottenOuting, isLongPast } from '../outingUtils';

const NOW = new Date(2027, 0, 9, 20);
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString();

describe('outingUtils', () => {
  it('an outing is active until it is done or cancelled', () => {
    expect(
      (['draft', 'planned', 'ongoing'] as const).every((status) => isActiveOuting({ status })),
    ).toBe(true);
    expect((['done', 'cancelled'] as const).some((status) => isActiveOuting({ status }))).toBe(
      false,
    );
  });

  it('an outing is long past a day after the last moment planned', () => {
    const start_date = hoursAgo(60);
    expect(isLongPast({ start_date, lasts_until: hoursAgo(24) }, NOW)).toBe(true);
    expect(isLongPast({ start_date, lasts_until: hoursAgo(23) }, NOW)).toBe(false);
  });

  it('counts from its start when the end is not known, and never without a date', () => {
    expect(isLongPast({ start_date: hoursAgo(25) }, NOW)).toBe(true);
    expect(isLongPast({ start_date: hoursAgo(23), lasts_until: null }, NOW)).toBe(false);
    expect(isLongPast({ start_date: null, lasts_until: null }, NOW)).toBe(false);
  });

  it('only an outing in progress can be forgotten', () => {
    const start_date = hoursAgo(48);
    expect(isForgottenOuting({ status: 'ongoing', start_date }, NOW)).toBe(true);
    expect(isForgottenOuting({ status: 'done', start_date }, NOW)).toBe(false);
  });
});
