import { formatOutingDate } from '../utils/hubSummaryUtils';

describe('formatOutingDate', () => {
  it('joins the day and the time', () => {
    const label = formatOutingDate('2026-11-14T13:00:00.000Z');
    expect(label).toContain(' · ');
    expect(label).toMatch(/\d{2}:\d{2}$/);
  });

  it('says « aujourd’hui » on the day itself only', () => {
    const start = new Date(2027, 0, 5, 15, 30).toISOString();
    expect(formatOutingDate(start, new Date(2027, 0, 5, 9))).toBe('aujourd’hui · 15:30');
    expect(formatOutingDate(start, new Date(2027, 0, 4, 23))).toBe('mar. 5 janv. · 15:30');
  });
});
