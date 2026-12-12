import { PlaceItem } from '../types/carte';
import { PlaceSearchHit } from '../types/placeSearch';
import { normalizePlaceName as normalizeName } from '../services/placeService';
import { findSamePlace } from './placeMerge';

/** Most results shown under the search bar. */
export const MAX_SEARCH_HITS = 8;
const MAX_LOCAL_HITS = 4;
/** Slots kept for areas (towns, districts), so that places never push them all out. */
const RESERVED_AREA_HITS = 2;

/** Shortest word allowed one typo. */
const MIN_TYPO_WORD_LENGTH = 5;

/** Whether two words differ by at most one letter added, removed or changed. */
const isOneEditApart = (a: string, b: string): boolean => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.slice(i) === long.slice(i + 1);
};

/** The word is in the name as typed, or with one typo (for words of 5 letters or more). */
const nameHasWord = (nameWords: readonly string[], name: string, word: string): boolean =>
  name.includes(word) ||
  (word.length >= MIN_TYPO_WORD_LENGTH &&
    nameWords.some((nameWord) => isOneEditApart(nameWord, word)));

/**
 * Places already loaded (Crazer or map tiles) whose name contains every word typed (accents
 * and case ignored; a word of 5 letters or more may have one typo): instant results, without
 * network.
 *
 * @param places - places of the map store
 * @param query - text typed by the user
 * @returns up to 4 matching places, in the order of `places`
 */
export function searchLoadedPlaces(places: readonly PlaceItem[], query: string): PlaceItem[] {
  const words = normalizeName(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  return places
    .filter((place) => {
      const name = normalizeName(place.title);
      const nameWords = name.split(' ');
      return words.every((word) => nameHasWord(nameWords, name, word));
    })
    .slice(0, MAX_LOCAL_HITS);
}

/**
 * Merges the sources of the search: places already loaded, Crazer places, then the places and
 * areas of the geocoder. A place found by several sources (same id, or same name within 100 m)
 * is shown once, from the first source. Places come before areas.
 *
 * @param loaded - places already on the map matching the text
 * @param crazer - places of the Crazer database matching the text
 * @param remote - hits of the search provider
 * @returns at most 8 hits, without duplicates (the first 2 areas always keep their place)
 */
export function mergeSearchHits(
  loaded: readonly PlaceItem[],
  crazer: readonly PlaceItem[],
  remote: readonly PlaceSearchHit[],
): PlaceSearchHit[] {
  const places: PlaceItem[] = [];
  const addPlace = (candidate: PlaceItem) => {
    const isKnown =
      places.some((place) => place.id === candidate.id) || findSamePlace(places, candidate);
    if (!isKnown) places.push(candidate);
  };
  loaded.forEach(addPlace);
  crazer.forEach(addPlace);
  remote.forEach((hit) => hit.kind === 'place' && addPlace(hit.place));

  const areas = remote.filter((hit) => hit.kind === 'area');
  const placeHits = places.map((place): PlaceSearchHit => ({ kind: 'place', place }));
  const shownAreas = areas.slice(0, RESERVED_AREA_HITS);
  return [...placeHits.slice(0, MAX_SEARCH_HITS - shownAreas.length), ...shownAreas];
}
