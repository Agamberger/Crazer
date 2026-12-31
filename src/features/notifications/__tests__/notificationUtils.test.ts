import { AppNotification } from '../types';
import {
  formatAge,
  groupNotifications,
  notificationMoment,
  splitActorName,
} from '../utils/notificationUtils';

const notification = (id: string, isRead: boolean): AppNotification => ({
  id,
  type: 'outing_change',
  body: 'Bob a ajouté « Bar » à « Samedi ».',
  at: null,
  route: '/outing/o1',
  createdAt: '2026-12-31T10:00:00Z',
  isRead,
  actor: { id: 'bob', name: 'Bob', avatarUrl: null },
});

describe('formatAge', () => {
  const now = new Date(2026, 11, 31, 14, 0);
  const at = (day: number, hour: number, minute = 0, second = 0) =>
    formatAge(new Date(2026, 11, day, hour, minute, second).toISOString(), now);

  it.each([
    [at(31, 13, 59, 30), 'à l’instant'],
    [at(31, 14, 5), 'à l’instant'],
    [at(31, 13, 55), 'il y a 5 min'],
    [at(31, 11), 'il y a 3 h'],
    [at(30, 23), 'hier'],
    [at(27, 9), 'il y a 4 jours'],
    [at(12, 9), '12 déc.'],
  ])('says %s', (age, expected) => {
    expect(age).toBe(expected);
  });

  it('keeps the hours just after midnight, the day before', () => {
    const night = new Date(2026, 11, 31, 0, 30);
    expect(formatAge(new Date(2026, 11, 30, 23, 45).toISOString(), night)).toBe('il y a 45 min');
    expect(formatAge(new Date(2026, 11, 30, 22, 0).toISOString(), night)).toBe('hier');
  });
});

describe('notificationMoment', () => {
  const at = new Date(2027, 0, 2, 18, 0).toISOString();

  it('gives the day of an outing, and only the hour of a step', () => {
    expect(notificationMoment({ type: 'outing_date', at })).toBe('sam. 2 janv. · 18:00');
    expect(notificationMoment({ type: 'outing_change', at })).toBe('18:00');
    expect(notificationMoment({ type: 'outing_change', at: null })).toBeNull();
  });
});

describe('splitActorName', () => {
  const actor = { id: 'bob', name: 'Bob', avatarUrl: null };

  it('puts the name aside', () => {
    expect(splitActorName({ actor, body: 'Bob vient.' })).toEqual({ name: 'Bob', text: ' vient.' });
  });

  it('keeps the quotes with their words', () => {
    expect(splitActorName({ actor, body: "Bob t'invite à « Samedi soir »." }).text).toBe(
      ' t’invite à «\u00a0Samedi soir\u00a0».',
    );
  });

  it('keeps the whole sentence for an unknown person, or a name that changed since', () => {
    expect(splitActorName({ actor: null, body: 'Bob vient.' }).text).toBe('Bob vient.');
    expect(splitActorName({ actor: { ...actor, name: 'Robert' }, body: 'Bob vient.' })).toEqual({
      name: '',
      text: 'Bob vient.',
    });
  });
});

describe('groupNotifications', () => {
  const summary = (...args: Parameters<typeof groupNotifications>) =>
    groupNotifications(...args).map((entry) =>
      entry.kind === 'title' ? entry.title : `${entry.notification.id}${entry.isNew ? '*' : ''}`,
    );

  it('puts the new ones first, with the ones being discovered', () => {
    const list = [notification('a', false), notification('b', true), notification('c', true)];
    expect(summary(list, new Set(['c']))).toEqual(['Nouvelles', 'a*', 'c*', 'Plus tôt', 'b']);
  });

  it('needs no title when they are all of the same kind', () => {
    expect(summary([notification('b', true)], new Set())).toEqual(['b']);
    expect(summary([notification('a', false)], new Set())).toEqual(['Nouvelles', 'a*']);
    expect(summary([], new Set())).toEqual([]);
  });
});
