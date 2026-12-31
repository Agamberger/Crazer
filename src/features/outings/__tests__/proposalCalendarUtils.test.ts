import {
  buildDayShortcuts,
  buildWeeks,
  describeProposedTime,
  formatDaysAhead,
  formatLongDay,
  formatWeeksTitle,
  isShortcutSelected,
  weekOffsetOf,
} from '../utils/proposalCalendarUtils';
import { ProposedTime } from '../types/creation';

const TUESDAY = new Date(2027, 0, 5, 22);

const weekendOf = (today: Date) => buildDayShortcuts(today)[2];

describe('proposalCalendarUtils', () => {
  it('buildWeeks starts with the current week, Monday first', () => {
    const weeks = buildWeeks(TUESDAY, 0);
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]).toBe('2027-01-04');
    expect(weeks[3][6]).toBe('2027-01-31');
    expect(buildWeeks(TUESDAY, 4)[0][0]).toBe('2027-02-01');
  });

  it('buildWeeks keeps a Sunday in the week that ends', () => {
    expect(buildWeeks(new Date(2027, 0, 10), 0)[0][6]).toBe('2027-01-10');
  });

  it('buildWeeks is not shifted by a change of clocks', () => {
    const weeks = buildWeeks(new Date(2027, 2, 22), 0);
    expect(new Set(weeks.flat()).size).toBe(28);
    expect(weeks[1][0]).toBe('2027-03-29');
  });

  it('formatWeeksTitle names one or two months', () => {
    expect(formatWeeksTitle(buildWeeks(TUESDAY, 0))).toBe('Janvier');
    expect(formatWeeksTitle(buildWeeks(new Date(2026, 11, 30), 0))).toBe('Décembre et janvier');
  });

  it('formatLongDay', () => {
    expect(formatLongDay('2027-01-09')).toBe('Samedi 9 janvier');
  });

  it('formatDaysAhead counts calendar days', () => {
    expect(formatDaysAhead('2027-01-05', TUESDAY)).toBe('aujourd’hui');
    expect(formatDaysAhead('2027-01-06', TUESDAY)).toBe('demain');
    expect(formatDaysAhead('2027-04-05', TUESDAY)).toBe('dans 90 jours');
  });

  it('describeProposedTime names every day, or « Maintenant » alone', () => {
    const time = {
      days: ['2027-01-09', '2027-01-10'],
      momentsByDay: { '2027-01-09': ['afternoon', 'evening'], '2027-01-10': ['morning'] },
      isNow: false,
    } satisfies ProposedTime;
    expect(describeProposedTime(time)).toEqual([
      'Samedi 9 janvier (aprem et soir)',
      'Dimanche 10 janvier (matin)',
    ]);
    expect(describeProposedTime({ ...time, isNow: true })).toEqual(['Maintenant']);
  });

  it('« Ce week-end » leaves out the afternoon once it is over', () => {
    expect(weekendOf(new Date(2027, 0, 9, 19)).moments['2027-01-09']).toEqual(['evening']);
    expect(weekendOf(new Date(2027, 0, 10, 19)).moments['2027-01-10']).toEqual(['evening']);
  });

  it('no shortcut proposes an evening that is over', () => {
    const shortcutsOf = (now: Date) =>
      buildDayShortcuts(now).map(({ id, detail, moments }) => [id, detail, moments]);
    expect(shortcutsOf(new Date(2027, 0, 9, 23, 15))).toEqual([
      ['tomorrow', 'dim. 10', { '2027-01-10': ['evening'] }],
      ['weekend', 'dim. 10', { '2027-01-10': ['afternoon'] }],
    ]);
    expect(shortcutsOf(new Date(2027, 0, 10, 23, 15))).toEqual([
      ['tomorrow', 'lun. 11', { '2027-01-11': ['evening'] }],
    ]);
  });

  it('buildDayShortcuts names the dates it proposes', () => {
    expect(buildDayShortcuts(TUESDAY)).toEqual([
      expect.objectContaining({ detail: 'mar. 5', moments: { '2027-01-05': ['evening'] } }),
      expect.objectContaining({ detail: 'mer. 6', moments: { '2027-01-06': ['evening'] } }),
      expect.objectContaining({
        detail: '9 et 10 janv.',
        moments: { '2027-01-09': ['afternoon', 'evening'], '2027-01-10': ['afternoon'] },
      }),
    ]);
  });

  it('« Ce week-end » is still this one on Saturday and Sunday', () => {
    expect(Object.keys(weekendOf(new Date(2027, 0, 9)).moments)).toEqual([
      '2027-01-09',
      '2027-01-10',
    ]);
    expect(Object.keys(weekendOf(new Date(2027, 0, 10)).moments)).toEqual(['2027-01-10']);
    expect(weekendOf(new Date(2027, 0, 30)).detail).toBe('30 et 31 janv.');
    expect(weekendOf(new Date(2027, 1, 24)).detail).toBe('27 et 28 févr.');
    expect(weekendOf(new Date(2027, 6, 28)).detail).toBe('31 juil. et 1 août');
  });

  it('isShortcutSelected needs every day and moment', () => {
    const weekend = weekendOf(TUESDAY);
    expect(isShortcutSelected(weekend, weekend.moments)).toBe(true);
    expect(isShortcutSelected(weekend, { '2027-01-09': ['afternoon', 'evening'] })).toBe(false);
    expect(
      isShortcutSelected(weekend, { '2027-01-09': ['evening'], '2027-01-10': ['afternoon'] }),
    ).toBe(false);
  });
});

describe('weekOffsetOf', () => {
  const today = new Date(2026, 11, 30, 18);

  it.each([
    ['this week', '2026-12-30', 0],
    ['the last day of the first page', '2027-01-24', 0],
    ['the first day of the second page', '2027-01-25', 4],
    ['a day already over', '2026-11-01', 0],
    ['further than the calendar goes', '2030-01-01', 48],
  ])('shows %s', (_name, day, expected) => {
    expect(weekOffsetOf(today, day)).toBe(expected);
  });
});
