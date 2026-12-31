import { getUserDisplayName, UserSearchResult } from '@/features/profil';
import { getFirstName } from '@/shared/utils/nameUtils';
import { normalizeText } from './wishUtils';

/** A name cut around the letters that match the search. */
export interface MatchedText {
  before: string;
  match: string;
  after: string;
}

/** Cuts `text` around the first match of `query`, whatever the case and the accents. */
export const splitMatch = (text: string, query: string): MatchedText => {
  const composed = text.trim().normalize('NFC');
  const searched = normalizeText(query);
  const start = searched ? normalizeText(composed).indexOf(searched) : -1;
  if (start < 0) return { before: composed, match: '', after: '' };
  const end = start + searched.length;
  return {
    before: composed.slice(0, start),
    match: composed.slice(start, end),
    after: composed.slice(end),
  };
};

/** 0 when the text starts with the search, 1 when one of its words does, 2 when it is inside. */
const rankMatch = (text: string, query: string): number | null => {
  const name = normalizeText(text);
  if (name.startsWith(query)) return 0;
  if (name.split(/[\s-]+/).some((word) => word.startsWith(query))) return 1;
  return name.includes(query) ? 2 : null;
};

/** Items whose name matches the search, best match first; all of them without a search. */
export const searchByName = <T>(
  items: ReadonlyArray<T>,
  query: string,
  nameOf: (item: T) => string,
): T[] => {
  const searched = normalizeText(query);
  if (!searched) return [...items];
  return items
    .flatMap((item) => {
      const rank = rankMatch(nameOf(item), searched);
      return rank === null ? [] : [{ item, rank }];
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
};

export const searchFriends = (
  friends: ReadonlyArray<UserSearchResult>,
  query: string,
): UserSearchResult[] => searchByName(friends, query, getUserDisplayName);

/** First name, or the full name when only the rest of it explains why the friend is found. */
export const shownFriendName = (friend: UserSearchResult, query: string): string => {
  const fullName = getUserDisplayName(friend);
  const firstName = getFirstName(fullName);
  return normalizeText(firstName).includes(normalizeText(query)) ? firstName : fullName;
};
