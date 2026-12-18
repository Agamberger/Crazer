import { DeviceEvent } from '../types';
import {
  busyEventsForDay,
  busyIntervalsForDay,
  findConflicts,
  mergeIntervals,
  pickBestDay,
  suggestDaySlot,
  suggestSlots,
} from '../utils/busyUtils';

const at = (day: string, time: string): Date => {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
};

let counter = 0;
const event = (
  day: string,
  from: string,
  to: string,
  overrides: Partial<DeviceEvent> = {},
): DeviceEvent => ({
  id: `e${++counter}`,
  calendarId: 'cal',
  title: 'Event',
  start: at(day, from),
  end: at(day, to),
  allDay: false,
  isBusy: true,
  ...overrides,
});

const DAY = '2026-12-19';

describe('mergeIntervals', () => {
  it('sorts and merges overlapping or touching intervals', () => {
    expect(
      mergeIntervals([
        { start: 600, end: 660 },
        { start: 60, end: 120 },
        { start: 100, end: 200 },
        { start: 660, end: 700 },
      ]),
    ).toEqual([
      { start: 60, end: 200 },
      { start: 600, end: 700 },
    ]);
  });

  it('returns an empty list for no interval', () => {
    expect(mergeIntervals([])).toEqual([]);
  });
});

describe('busyEventsForDay / busyIntervalsForDay', () => {
  it('keeps timed busy events of the day, sorted', () => {
    const late = event(DAY, '20:00', '22:00');
    const early = event(DAY, '09:00', '10:00');
    expect(busyEventsForDay([late, early], DAY)).toEqual([early, late]);
  });

  it('ignores all-day events, free events and other days', () => {
    const events = [
      event(DAY, '00:00', '23:59', { allDay: true }),
      event(DAY, '10:00', '11:00', { isBusy: false }),
      event('2026-12-20', '10:00', '11:00'),
    ];
    expect(busyEventsForDay(events, DAY)).toEqual([]);
  });

  it('clips an event that crosses midnight to the day', () => {
    const overnight: DeviceEvent = {
      ...event(DAY, '22:00', '23:00'),
      end: at('2026-12-20', '02:00'),
    };
    expect(busyIntervalsForDay([overnight], DAY)).toEqual([{ start: 1320, end: 1440 }]);
    expect(busyIntervalsForDay([overnight], '2026-12-20')).toEqual([{ start: 0, end: 120 }]);
  });
});

describe('suggestDaySlot', () => {
  it('proposes the whole evening on a free day', () => {
    expect(suggestDaySlot([])).toEqual({ start: '18:00', end: '23:00' });
  });

  it('keeps the part of the evening after a busy block', () => {
    expect(suggestDaySlot([{ start: 17 * 60, end: 19 * 60 }])).toEqual({
      start: '19:00',
      end: '23:00',
    });
  });

  it('falls back to the longest free window when the evening is too short', () => {
    const busy = [{ start: 19 * 60, end: 23 * 60 }];
    expect(suggestDaySlot(busy)).toEqual({ start: '08:00', end: '13:00' });
  });

  it('returns null when no window is long enough', () => {
    const busy = [
      { start: 8 * 60, end: 9 * 60 },
      { start: 10 * 60 + 30, end: 12 * 60 },
      { start: 13 * 60, end: 15 * 60 },
      { start: 16 * 60 + 30, end: 18 * 60 + 30 },
      { start: 20 * 60, end: 23 * 60 },
    ];
    expect(suggestDaySlot(busy)).toBeNull();
  });
});

describe('suggestSlots / pickBestDay', () => {
  const days = ['2026-12-19', '2026-12-20', '2026-12-21'];
  const events = [
    event('2026-12-19', '18:00', '23:00', { title: 'Concert' }),
    event('2026-12-20', '20:00', '21:00'),
  ];

  it('builds one suggestion per day with its busy events', () => {
    const suggestions = suggestSlots(days, events);
    expect(suggestions.map((s) => s.day)).toEqual(days);
    expect(suggestions[0].busyEvents.map((e) => e.title)).toEqual(['Concert']);
    expect(suggestions[2].slot).toEqual({ start: '18:00', end: '23:00' });
  });

  it('picks the day with the longest free slot, the earliest on a tie', () => {
    expect(pickBestDay(suggestSlots(days, events))).toBe('2026-12-21');
    expect(pickBestDay(suggestSlots(days, []))).toBe('2026-12-19');
  });

  it('returns null when no day has a slot', () => {
    const busyAll = [event('2026-12-19', '08:00', '23:00')];
    expect(pickBestDay(suggestSlots(['2026-12-19'], busyAll))).toBeNull();
    expect(pickBestDay([])).toBeNull();
  });
});

describe('findConflicts', () => {
  it('returns the busy events overlapping a period', () => {
    const dinner = event(DAY, '19:00', '21:00');
    const morning = event(DAY, '08:00', '09:00');
    const touching = event(DAY, '21:00', '22:00');
    expect(findConflicts([morning, dinner, touching], at(DAY, '20:00'), at(DAY, '21:00'))).toEqual([
      dinner,
    ]);
  });

  it('ignores free and all-day events', () => {
    const free = event(DAY, '19:00', '21:00', { isBusy: false });
    const allDay = event(DAY, '00:00', '23:59', { allDay: true });
    expect(findConflicts([free, allDay], at(DAY, '20:00'), at(DAY, '22:00'))).toEqual([]);
  });
});
