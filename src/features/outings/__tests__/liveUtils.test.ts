import { PlannedOutingRow } from '@/shared/types';
import { OutingMember } from '../types/scheduling';
import { OutingPlace, StepGroup, ThreadStep } from '../types/thread';
import {
  canStartOuting,
  destinationOf,
  directionsUrl,
  formatMinutes,
  groupPresences,
  liveStatus,
  outingSummary,
} from '../utils/liveUtils';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute);
const iso = (day: number, hour: number, minute = 0) => at(day, hour, minute).toISOString();

const step = (overrides: Partial<PlannedOutingRow>) =>
  ({
    id: 's1',
    title: 'Resto',
    scheduled_for: iso(14, 20),
    started_at: null,
    finished_at: null,
    ended_outing: false,
    ...overrides,
  }) as PlannedOutingRow;

const member = (userId: string, status: OutingMember['status'] = 'accepted'): OutingMember => ({
  userId,
  displayName: userId,
  avatarUrl: null,
  status,
  isOrganizer: userId === 'alice',
});

const place = (overrides: Partial<OutingPlace> = {}): OutingPlace => ({
  id: 'p1',
  name: 'Chez Lulu',
  address: '1 rue X',
  category: null,
  googlePlaceId: null,
  latitude: null,
  longitude: null,
  isPublic: true,
  isMine: false,
  ...overrides,
});

describe('canStartOuting', () => {
  const outing = { start_date: iso(14, 20), status: 'planned' as const };

  it.each([
    ['earlier the same day', at(14, 9), true],
    ['after midnight', at(15, 1), true],
    ['the day before', at(13, 20), false],
    ['the next evening', at(15, 20), false],
  ])('%s', (_label, now, expected) => {
    expect(canStartOuting(outing, now)).toBe(expected);
  });

  it('not without a date, nor once started or over', () => {
    expect(canStartOuting({ ...outing, start_date: null }, at(14, 20))).toBe(false);
    expect(canStartOuting({ ...outing, status: 'ongoing' }, at(14, 20))).toBe(false);
    expect(canStartOuting({ ...outing, status: 'done' }, at(14, 20))).toBe(false);
  });
});

describe('liveStatus', () => {
  it.each([
    ['to come', {}, at(14, 19, 15), 'À 20:00 · dans 45 min'],
    ['on time', {}, at(14, 20, 3), 'C’est l’heure'],
    ['late', {}, at(14, 21, 5), 'Prévu à 20:00 · 1h05 de retard'],
    ['in progress', { started_at: iso(14, 20, 10) }, at(14, 21), 'En cours depuis 20:10'],
    [
      'done',
      { started_at: iso(14, 20, 10), finished_at: iso(14, 21, 30) },
      at(14, 22),
      'Fait à 20:10 · 1h20',
    ],
  ])('%s', (_label, overrides, now, expected) => {
    expect(liveStatus(step(overrides), now)).toBe(expected);
  });

  it('formats durations', () => {
    expect([5, 60, 125].map(formatMinutes)).toEqual(['5 min', '1h', '2h05']);
  });
});

describe('groupPresences', () => {
  it('someone without news is on the way, someone who does not come is nowhere', () => {
    const groups = groupPresences(
      [member('alice'), member('bob'), member('carl'), member('dana', 'invited')],
      [
        { userId: 'alice', status: 'here' },
        { userId: 'carl', status: 'left' },
        { userId: 'dana', status: 'here' },
      ],
    );
    const ids = (list: OutingMember[]) => list.map(({ userId }) => userId);
    expect(ids(groups.here)).toEqual(['alice']);
    expect(ids(groups.onTheWay)).toEqual(['bob']);
    expect(ids(groups.left)).toEqual(['carl']);
  });
});

describe('directions', () => {
  it('uses the best thing known about the place', () => {
    expect(directionsUrl(place({ latitude: 48.8, longitude: 2.3 }))).toMatch(
      /destination=48.8,2.3$/,
    );
    expect(directionsUrl(place())).toMatch(/destination=Chez%20Lulu%2C%201%20rue%20X$/);
    expect(directionsUrl(place({ name: null, googlePlaceId: 'g1' }))).toMatch(
      /destination=Lieu&destination_place_id=g1$/,
    );
    expect(directionsUrl(place({ name: null, address: null }))).toBeNull();
  });

  it('goes to the place of my group', () => {
    const group = (id: string, userId: string) =>
      ({ place: place({ id }), members: [member(userId)] }) as StepGroup;
    const split = {
      kind: 'split',
      step: step({}),
      groups: [group('p1', 'alice'), group('p2', 'bob')],
    } as ThreadStep;
    expect(destinationOf(split, 'bob')?.id).toBe('p2');
    expect(destinationOf(split, 'dana')).toBeNull();
  });
});

describe('outingSummary', () => {
  it('counts what was done', () => {
    const done = (from: string, to: string) => step({ started_at: from, finished_at: to });
    expect(
      outingSummary([done(iso(14, 19), iso(14, 20)), done(iso(14, 20), iso(14, 23, 40)), step({})]),
    ).toBe('2 étapes, de 19:00 à 23:40.');
    expect(outingSummary([step({})])).toBe('La sortie est terminée.');
  });
});
