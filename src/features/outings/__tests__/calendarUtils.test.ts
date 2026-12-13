import { OutingRow } from '@/shared/types';
import {
  OUTING_CALENDAR_DURATION_MS,
  formatCalendarTitle,
  isSameDay,
  outingsToCalendarEvents,
  shiftCalendarDate,
  startOfDay,
} from '../utils/calendarUtils';

const outing = (overrides: Partial<OutingRow>): OutingRow => ({
  id: 'o1',
  title: 'Bowling',
  description: null,
  start_date: '2026-12-05T18:00:00.000Z',
  created_by: 'alice',
  status: 'planned',
  cover_image: null,
  outing_type: 'one_day',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...overrides,
});

describe('outingsToCalendarEvents', () => {
  it('place une sortie datée avec une durée par défaut', () => {
    const [event] = outingsToCalendarEvents([outing({})]);
    expect(event.title).toBe('Bowling');
    expect(event.start.toISOString()).toBe('2026-12-05T18:00:00.000Z');
    expect(event.end.getTime() - event.start.getTime()).toBe(OUTING_CALENDAR_DURATION_MS);
    expect(event.outing.id).toBe('o1');
  });

  it('ignore les sorties sans date, annulées ou à la date invalide', () => {
    const events = outingsToCalendarEvents([
      outing({ id: 'a', start_date: null }),
      outing({ id: 'b', status: 'cancelled' }),
      outing({ id: 'c', start_date: 'pas une date' }),
      outing({ id: 'd', status: 'done' }),
    ]);
    expect(events.map((e) => e.outing.id)).toEqual(['d']);
  });
});

describe('shiftCalendarDate', () => {
  const base = new Date(2026, 0, 31);

  it('avance d’un jour, d’une semaine', () => {
    expect(shiftCalendarDate(base, 'day', 1)).toEqual(new Date(2026, 1, 1));
    expect(shiftCalendarDate(base, 'week', -1)).toEqual(new Date(2026, 0, 24));
  });

  it('avance d’un mois sans déborder sur le mois suivant', () => {
    expect(shiftCalendarDate(base, 'month', 1)).toEqual(new Date(2026, 1, 28));
    expect(shiftCalendarDate(new Date(2026, 0, 15), 'month', -1)).toEqual(new Date(2025, 11, 15));
  });

  it('ne modifie pas la date reçue', () => {
    shiftCalendarDate(base, 'month', 1);
    expect(base).toEqual(new Date(2026, 0, 31));
  });
});

describe('formatCalendarTitle', () => {
  const date = new Date(2026, 11, 5); // samedi 5 décembre 2026

  it('formate le jour, la semaine et le mois', () => {
    expect(formatCalendarTitle(date, 'day')).toMatch(/^Sam\.? 5 déc\.? 2026$/);
    expect(formatCalendarTitle(date, 'month')).toBe('Décembre 2026');
    expect(formatCalendarTitle(date, 'week')).toMatch(/^30 nov\.? – 6 déc\.? 2026$/);
  });
});

describe('isSameDay / startOfDay', () => {
  it('compare les jours calendaires, pas les heures', () => {
    expect(isSameDay(new Date(2026, 11, 5, 0, 1), new Date(2026, 11, 5, 23, 59))).toBe(true);
    expect(isSameDay(new Date(2026, 11, 5, 23, 59), new Date(2026, 11, 6, 0, 1))).toBe(false);
    expect(isSameDay(new Date(2026, 11, 5), new Date(2027, 11, 5))).toBe(false);
  });

  it('ramène une date à minuit local', () => {
    expect(startOfDay(new Date(2026, 11, 5, 18, 30))).toEqual(new Date(2026, 11, 5));
  });
});
