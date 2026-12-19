import { normalizePlaceName } from '../services/placeService';
import { PlaceSearchHit } from '../types/placeSearch';

const PUNCTUATION = /[\s'’`´\-–—_.,;:!?()]+/g;

const keyOf = (hit: PlaceSearchHit): string => (hit.kind === 'place' ? hit.place.id : hit.key);

const nameOf = (hit: PlaceSearchHit): string => (hit.kind === 'place' ? hit.place.title : hit.name);

const comparableName = (name: string): string =>
  normalizePlaceName(name).replace(PUNCTUATION, ' ').trim();

const NEARBY_EXACT = 0;
const WORLDWIDE_EXACT_AREA = 1;
const NEARBY_OTHER = 2;
const WORLDWIDE_EXACT_PLACE = 3;
const WORLDWIDE_OTHER = 4;
const TIER_COUNT = 5;

/**
 * Orders the hits of the search near the user and of the unrestricted search. Names are compared
 * with case, accents, spaces and punctuation ignored (« saint etienne » is « Saint-Étienne »).
 * The order is: nearby hits named exactly what was typed; far areas (towns, districts) named
 * exactly what was typed, so a far town typed in full is never hidden by nearby partial matches
 * such as « Rue de Lyon »; the other nearby hits; far places named exactly what was typed; the
 * other far hits. A far place (a shop called « Boulangerie » elsewhere) never goes before the
 * places close to the user.
 *
 * @param query - text typed by the user
 * @param nearby - hits found around the user, best first
 * @param worldwide - hits found anywhere, best first
 * @returns every hit once, in the order to show them
 */
export function rankNearbyAndWorldwide(
  query: string,
  nearby: readonly PlaceSearchHit[],
  worldwide: readonly PlaceSearchHit[],
): PlaceSearchHit[] {
  const typedName = comparableName(query);
  const seen = new Set<string>();
  const tiers: PlaceSearchHit[][] = Array.from({ length: TIER_COUNT }, () => []);
  const sort = (hits: readonly PlaceSearchHit[], tierOf: (hit: PlaceSearchHit) => number) => {
    for (const hit of hits) {
      if (seen.has(keyOf(hit))) continue;
      seen.add(keyOf(hit));
      tiers[tierOf(hit)].push(hit);
    }
  };
  const isExact = (hit: PlaceSearchHit): boolean => comparableName(nameOf(hit)) === typedName;
  sort(nearby, (hit) => (isExact(hit) ? NEARBY_EXACT : NEARBY_OTHER));
  sort(worldwide, (hit) => {
    if (!isExact(hit)) return WORLDWIDE_OTHER;
    return hit.kind === 'area' ? WORLDWIDE_EXACT_AREA : WORLDWIDE_EXACT_PLACE;
  });
  return tiers.flat();
}
