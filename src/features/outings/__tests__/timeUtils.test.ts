import { formatDuration } from '../utils/timeUtils';

describe('formatDuration', () => {
  it.each([
    [45, '45 min'],
    [60, '1h'],
    [90, '1h30'],
    [125, '2h05'],
  ])('formats %d minutes as « %s »', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });

  it.each([null, 0, -5])('gives nothing without a duration (%s)', (minutes) => {
    expect(formatDuration(minutes)).toBeNull();
  });
});
