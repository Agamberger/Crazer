import { OutingRow } from '@/shared/types';
import {
  OUTING_CALENDAR_DURATION_MS,
  formatCalendarTitle,
  isSameDay,
  isSamePeriod,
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
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: 'one_day',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...overrides,
});

const localIso = (hour: number, minute = 0): string =>
  new Date(2026, 11, 5, hour, minute).toISOString();

describe('outingsToCalendarEvents', () => {
  it('termine une sortie tardive avant minuit pour qu’elle ne déborde pas sur le lendemain', () => {
    const [event] = outingsToCalendarEvents([outing({ start_date: localIso(23) })]);
    expect(isSameDay(event.start, event.end)).toBe(true);
    expect(event.end).toEqual(new Date(2026, 11, 5, 23, 59));
  });

  it('garde la durée complète quand la sortie finit avant minuit', () => {
    const [event] = outingsToCalendarEvents([outing({ start_date: localIso(21, 59) })]);
    expect(event.end).toEqual(new Date(2026, 11, 5, 23, 59));
    const [early] = outingsToCalendarEvents([outing({ start_date: localIso(21) })]);
    expect(early.end).toEqual(new Date(2026, 11, 5, 23));
  });

  it('place une sortie datée avec une durée par défaut', () => {
    const [event] = outingsToCalendarEvents([outing({ start_date: localIso(18) })]);
    expect(event.title).toBe('Bowling');
    expect(event.start).toEqual(new Date(2026, 11, 5, 18));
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

  it('précise l’année des deux côtés quand la semaine change d’année', () => {
    expect(formatCalendarTitle(new Date(2026, 11, 30), 'week')).toMatch(
      /^28 déc\.? 2026 – 3 janv\.? 2027$/,
    );
  });

  it('ne répète pas le mois quand la semaine tient dans un seul mois', () => {
    expect(formatCalendarTitle(new Date(2026, 11, 9), 'week')).toMatch(/^7 – 13 déc\.? 2026$/);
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

describe('isSamePeriod', () => {
  const reference = new Date(2026, 11, 9, 15);

  it('compare le jour en vue jour', () => {
    expect(isSamePeriod(new Date(2026, 11, 9, 8), reference, 'day')).toBe(true);
    expect(isSamePeriod(new Date(2026, 11, 10), reference, 'day')).toBe(false);
  });

  it('compare la semaine (du lundi au dimanche) en vue semaine', () => {
    expect(isSamePeriod(new Date(2026, 11, 7), reference, 'week')).toBe(true);
    expect(isSamePeriod(new Date(2026, 11, 13), reference, 'week')).toBe(true);
    expect(isSamePeriod(new Date(2026, 11, 6), reference, 'week')).toBe(false);
    expect(isSamePeriod(new Date(2026, 11, 14), reference, 'week')).toBe(false);
  });

  it('compare le mois en vue mois, année comprise', () => {
    expect(isSamePeriod(new Date(2026, 11, 1), reference, 'month')).toBe(true);
    expect(isSamePeriod(new Date(2026, 10, 30), reference, 'month')).toBe(false);
    expect(isSamePeriod(new Date(2025, 11, 9), reference, 'month')).toBe(false);
  });
});
