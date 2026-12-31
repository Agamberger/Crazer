import { reminderStatus } from '../utils/reminderUtils';

const NOW = new Date('2027-01-05T12:00:00Z');

describe('reminderStatus', () => {
  it.each([
    ['never reminded', undefined, 'ready'],
    ['reminded an hour ago', '2027-01-05T11:00:00Z', 'sent'],
    ['reminded the day before', '2027-01-04T12:00:00Z', 'ready'],
  ])('a guest without an answer, %s', (_name, remindedAt, expected) => {
    expect(reminderStatus({ status: 'invited', remindedAt }, NOW)).toBe(expected);
  });

  it.each(['accepted', 'maybe', 'declined'] as const)('nothing to ask once %s', (status) => {
    expect(reminderStatus({ status, remindedAt: '2027-01-05T11:00:00Z' }, NOW)).toBeNull();
  });
});
