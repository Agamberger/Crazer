import { UserSearchResult } from '@/features/profil';
import { searchFriends, shownFriendName, splitMatch } from '../utils/friendSearch';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

const friend = (fullName: string): UserSearchResult => ({
  id: fullName,
  fullName,
  email: null,
  avatarUrl: null,
  friendshipStatus: 'accepted',
});

const search = (names: string[], query: string) =>
  searchFriends(names.map(friend), query).map(({ id }) => id);

describe('friendSearch', () => {
  it('puts first the names that start with the search, then their other words', () => {
    expect(search(['Charles Dupont', 'Tom Leroy', 'Léa Petit', 'Bob Roy'], 'le')).toEqual([
      'Léa Petit',
      'Tom Leroy',
      'Charles Dupont',
    ]);
    expect(search(['Bob', 'Anna'], ' ')).toEqual(['Bob', 'Anna']);
  });

  it('cuts the name around the match, and keeps its accents', () => {
    expect(splitMatch('Hélène', 'ele')).toEqual({ before: 'H', match: 'élè', after: 'ne' });
    expect(splitMatch('Bob', '')).toEqual({ before: 'Bob', match: '', after: '' });
    expect(splitMatch('Le\u0301a', 'lea').match).toBe('Léa');
  });

  it('shows the full name when the match is not in the first one', () => {
    expect(shownFriendName(friend('Tom Leroy'), 'to')).toBe('Tom');
    expect(shownFriendName(friend('Tom Leroy'), 'ler')).toBe('Tom Leroy');
  });
});
