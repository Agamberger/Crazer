import { PlaceItem } from '../types/carte';

/** Distance under which two places with the same name are the same place (m). */
export const SAME_PLACE_DISTANCE_M = 75;
const EARTH_RADIUS_M = 6_371_000;

const normalizeName = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Great-circle distance between two places.
 *
 * @returns the distance in meters
 */
export function distanceM(
  a: Pick<PlaceItem, 'latitude' | 'longitude'>,
  b: Pick<PlaceItem, 'latitude' | 'longitude'>,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/**
 * Adds OpenStreetMap places to the places of the database, skipping the ones already there
 * (same name, accents and case ignored, within 75 m — e.g. an OSM place someone saved).
 *
 * @param saved - places loaded from the database (kept first, unchanged)
 * @param osm - places loaded from OpenStreetMap
 * @returns the merged list
 */
export function mergeOsmPlaces(
  saved: readonly PlaceItem[],
  osm: readonly PlaceItem[],
): PlaceItem[] {
  const savedIds = new Set(saved.map((place) => place.id));
  const savedByName = new Map<string, PlaceItem[]>();
  saved.forEach((place) => {
    const name = normalizeName(place.title);
    savedByName.set(name, [...(savedByName.get(name) ?? []), place]);
  });
  const extra = osm.filter((candidate) => {
    if (savedIds.has(candidate.id)) return false;
    const sameName = savedByName.get(normalizeName(candidate.title)) ?? [];
    return !sameName.some((place) => distanceM(place, candidate) <= SAME_PLACE_DISTANCE_M);
  });
  return [...saved, ...extra];
}

/** Distance under which a Google place and a map place with a similar name are the same (m). */
export const LINK_DISTANCE_M = 100;

/** Articles and kinds of venue that say nothing about which place a name stands for. */
const GENERIC_NAME_WORDS: ReadonlySet<string> = new Set([
  'a',
  'au',
  'aux',
  'chez',
  'd',
  'de',
  'des',
  'du',
  'et',
  'l',
  'la',
  'le',
  'les',
  'the',
  'and',
  'bar',
  'bistro',
  'bistrot',
  'boulangerie',
  'brasserie',
  'cafe',
  'cinema',
  'creperie',
  'hotel',
  'jardin',
  'musee',
  'parc',
  'pizzeria',
  'pub',
  'restaurant',
  'resto',
  'theatre',
]);

/**
 * The distinctive words of a name: accents, case and punctuation ignored, articles and kinds of
 * venue removed (« Brasserie Vieilledent » → `vieilledent`).
 *
 * @param name - place name
 * @returns the distinctive words, sorted and joined by a space (empty when there are none)
 */
const distinctiveName = (name: string): string =>
  normalizeName(name)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 0 && !GENERIC_NAME_WORDS.has(word))
    .sort()
    .join(' ');

/**
 * Whether two place names stand for the same place: the same name, or the same distinctive
 * words when there are some (« VIEILLEDENT » and « Brasserie Vieilledent », but not « Le Bar »
 * and « Le Bar à Huîtres »).
 */
export const isSameName = (a: string, b: string): boolean => {
  if (normalizeName(a) === normalizeName(b)) return true;
  const distinctive = distinctiveName(a);
  return distinctive.length > 0 && distinctive === distinctiveName(b);
};

/**
 * The place already on the map that a place picked in the Google search stands for: the
 * closest non-Google place within 100 m with the same name or the same distinctive words
 * (accents, case, articles and kinds of venue ignored).
 *
 * @param places - places shown on the map
 * @param candidate - place picked in the search
 * @returns the matching place, or `undefined`
 */
export function findSamePlace(
  places: readonly PlaceItem[],
  candidate: PlaceItem,
): PlaceItem | undefined {
  if (!normalizeName(candidate.title)) return undefined;
  let closest: PlaceItem | undefined;
  let closestDistance = LINK_DISTANCE_M;
  places.forEach((place) => {
    if (place.googlePlaceId || place.id === candidate.id) return;
    if (!isSameName(place.title, candidate.title)) return;
    const distance = distanceM(place, candidate);
    if (distance <= closestDistance) {
      closest = place;
      closestDistance = distance;
    }
  });
  return closest;
}
