import { getFirstName } from '../nameUtils';

describe('getFirstName', () => {
  it('takes the first word of the full name', () => {
    expect(getFirstName('  Alice   Dupont ', 'alice@crazer.app')).toBe('Alice');
  });

  it('falls back to the local part of the email, else an empty string', () => {
    expect(getFirstName(null, 'bob@crazer.app')).toBe('bob');
    expect(getFirstName('', undefined)).toBe('');
  });
});
