import { registerUserScopedReset } from '@/shared/store/sessionReset';
import { OSM_DETAILS_MAX_AGE_MS } from '../constants';
import { PlaceCategoryFilter } from '../types/carte';
import { OsmElementRef, OsmPlaceDetails } from '../types/osm';
import { osmElementOfTilePlaceId } from '../utils/osmElement';
import { tagsToDetails } from '../utils/osmTags';
import { createQuotaGuard } from './googlePlaces/quotaGuard';
import { createSessionMemoryCache } from './googlePlaces/sessionMemoryCache';
import { readStoredOsmDetails, saveOsmDetails, StoredOsmDetails } from './osmDetailsRepository';
import { lookUpOverpassPlace, OsmPlacesError } from './overpassClient';

export type { OsmPlaceDetails } from '../types/osm';
export { tagsToDetails } from '../utils/osmTags';
export {
  buildDetailsQuery,
  DETAILS_SEARCH_RADIUS_M,
  OsmPlacesError,
  OVERPASS_API_URLS,
  OVERPASS_CLIENT_TIMEOUT_MS,
} from './overpassClient';

const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX_PLACES = 200;
/** Pause after every Overpass instance refused a request (rate limit or overload). */
const BACKOFF_MS = 60 * 1000;

/** OSM tags kept on the map, grouped by Crazer category. */
const CATEGORY_TAGS: readonly [PlaceCategoryFilter, string, readonly string[]][] = [
  ['resto', 'amenity', ['restaurant', 'cafe', 'fast_food', 'ice_cream', 'food_court']],
  ['bar', 'amenity', ['bar', 'pub', 'biergarten', 'nightclub']],
  ['culture', 'amenity', ['cinema', 'theatre', 'arts_centre']],
  ['culture', 'tourism', ['museum', 'gallery', 'attraction']],
  [
    'activite',
    'leisure',
    ['bowling_alley', 'escape_game', 'amusement_arcade', 'miniature_golf', 'sports_centre'],
  ],
  ['activite', 'tourism', ['theme_park', 'zoo']],
  ['nature', 'leisure', ['park', 'garden', 'nature_reserve']],
  ['nature', 'tourism', ['viewpoint']],
];

/** Every OSM value shown on the map (the map frame filters tile places with it). */
export const KEPT_OSM_VALUES: readonly string[] = Array.from(
  new Set(CATEGORY_TAGS.flatMap(([, , values]) => values)),
);

/** Category of each kept OSM value (the first group listing a value wins). */
const CATEGORY_OF_VALUE: ReadonlyMap<string, PlaceCategoryFilter> = new Map(
  [...CATEGORY_TAGS]
    .reverse()
    .flatMap(([category, , values]) =>
      values.map((value): [string, PlaceCategoryFilter] => [value, category]),
    ),
);

/**
 * Crazer category of an OSM element.
 *
 * @param tags - OSM tags
 * @returns the category, or `null` when the element is not a kept place
 */
export function categoryOfOsmTags(tags: Record<string, string>): PlaceCategoryFilter | null {
  const match = CATEGORY_TAGS.find(([, key, values]) => values.includes(tags[key] ?? ''));
  return match ? match[0] : null;
}

/**
 * Crazer category of an OSM value, whatever its key (`restaurant`, `pub`, `museum`…), as
 * given by the `subclass` of the vector tile places.
 *
 * @param value - OSM value
 * @returns the category, or `null` when the place is not kept
 */
export function categoryOfOsmValue(value: string): PlaceCategoryFilter | null {
  return CATEGORY_OF_VALUE.get(value) ?? null;
}

const detailsCache = createSessionMemoryCache<OsmPlaceDetails | 'not_found'>(
  CACHE_MAX_PLACES,
  CACHE_TTL_MS,
);
const backoff = createQuotaGuard(BACKOFF_MS);
const inFlight = new Map<string, Promise<OsmPlaceDetails | null>>();

const isFresh = (stored: StoredOsmDetails): boolean =>
  Date.now() - stored.fetchedAt.getTime() < OSM_DETAILS_MAX_AGE_MS;

/** Stored details of an element; a database failure only means « not stored ». */
const readStored = async (element: OsmElementRef | null): Promise<StoredOsmDetails | null> => {
  if (!element) return null;
  try {
    return await readStoredOsmDetails(element);
  } catch {
    return null;
  }
};

/** Fetches the place from Overpass (by element, else by name and position) and shares its useful tags in Crazer (best effort). */
const fetchFromOverpass = async (
  element: OsmElementRef | null,
  name: string,
  latitude: number,
  longitude: number,
): Promise<OsmPlaceDetails | null> => {
  try {
    backoff.assertAvailable();
  } catch {
    throw new OsmPlacesError('rate_limited', 'pause after a refused request');
  }
  try {
    const byElement = element ? await lookUpOverpassPlace({ element }, latitude, longitude) : null;
    const place = byElement ?? (await lookUpOverpassPlace({ name }, latitude, longitude));
    if (!place) return null;
    saveOsmDetails(place.element, place.tags, place.city).catch(() => undefined);
    return tagsToDetails(place.tags, place.city);
  } catch (error: unknown) {
    if (error instanceof OsmPlacesError && error.kind !== 'network') backoff.reportQuotaExceeded();
    throw error;
  }
};

/**
 * Details of an OSM place of the map (address, hours, contact, social links, facts), looked up
 * when its sheet opens: first in Crazer's shared cache (`osm_place_details`, fresh for 30
 * days), else on the public Overpass instances, the result being stored for every user. Kept in
 * memory for the session; when Overpass fails, stale stored details are still shown.
 *
 * @param placeId - map id of the place (`osm-tile/<id>`, memory cache key)
 * @param name - name of the place (lookup when its id does not encode its OSM element)
 * @param latitude - latitude of the place
 * @param longitude - longitude of the place
 * @returns the details, or `null` when OSM has no such element
 * @throws OsmPlacesError on failure with nothing stored (`rate_limited` during the pause)
 */
export async function fetchOsmPlaceDetails(
  placeId: string,
  name: string,
  latitude: number,
  longitude: number,
): Promise<OsmPlaceDetails | null> {
  const cached = detailsCache.get(placeId);
  if (cached) return cached === 'not_found' ? null : cached;
  const pending = inFlight.get(placeId);
  if (pending) return pending;

  const request = (async () => {
    const element = osmElementOfTilePlaceId(placeId);
    const stored = await readStored(element);
    let details: OsmPlaceDetails | null;
    if (stored && isFresh(stored)) {
      details = tagsToDetails(stored.tags, stored.city);
    } else {
      try {
        details = await fetchFromOverpass(element, name, latitude, longitude);
      } catch (error: unknown) {
        if (!stored) throw error;
        return tagsToDetails(stored.tags, stored.city);
      }
    }
    detailsCache.set(placeId, details ?? 'not_found');
    return details;
  })().finally(() => inFlight.delete(placeId));

  inFlight.set(placeId, request);
  return request;
}

/** Empties the details cache and the pause (logout, tests). */
export function clearOsmPlacesCache(): void {
  detailsCache.clear();
  inFlight.clear();
  backoff.reset();
}

registerUserScopedReset(clearOsmPlacesCache);
