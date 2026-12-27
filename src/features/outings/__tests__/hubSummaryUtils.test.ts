import { formatOutingDate } from '../utils/hubSummaryUtils';

describe('formatOutingDate', () => {
  it('joins the day and the time', () => {
    const label = formatOutingDate('2026-11-14T13:00:00.000Z');
    expect(label).toContain(' · ');
    expect(label).toMatch(/\d{2}:\d{2}$/);
  });
});
