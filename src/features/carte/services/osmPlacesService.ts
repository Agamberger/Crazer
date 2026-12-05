import { registerUserScopedReset } from '@/shared/store/sessionReset';
import { PlaceCategoryFilter, UNKNOWN_PLACE_ADDRESS } from '../types/carte';
import { createQuotaGuard } from './googlePlaces/quotaGuard';
import { createSessionMemoryCache } from './googlePlaces/sessionMemoryCache';

/** Public Overpass API instances (OpenStreetMap data, ODbL — credited on the map), in order. */
export const OVERPASS_API_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
] as const;
const OVERPASS_TIMEOUT_S = 25;
/** Radius around a tile place in which its OSM element is looked up by name (m). */
export const DETAILS_SEARCH_RADIUS_M = 60;
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX_PLACES = 200;
/** Pause after Overpass refuses a request (rate limit or overload). */
const BACKOFF_MS = 60 * 1000;
/** HTTP statuses of an overloaded or rate-limiting Overpass instance. */
const OVERLOAD_STATUSES = new Set([429, 502, 503, 504]);
/** Time after which an instance that does not answer is abandoned for the next one (ms). */
export const OVERPASS_CLIENT_TIMEOUT_MS = 20 * 1000;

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

/** Why loading OSM places failed. */
export class OsmPlacesError extends Error {
  readonly kind: 'rate_limited' | 'network' | 'invalid_response';

  constructor(kind: OsmPlacesError['kind'], detail?: string) {
    super(detail ? `[osm:${kind}] ${detail}` : `[osm:${kind}]`);
    this.name = 'OsmPlacesError';
    this.kind = kind;
  }
}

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
  const match = CATEGORY_TAGS.find(([, , values]) => values.includes(value));
  return match ? match[0] : null;
}

const formatAddress = (tags: Record<string, string>): string => {
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  const city = [tags['addr:postcode'], tags['addr:city']].filter(Boolean).join(' ');
  return [street, city].filter(Boolean).join(', ') || UNKNOWN_PLACE_ADDRESS;
};

/** Details of a place found in OpenStreetMap, shown on its card. */
export interface OsmPlaceDetails {
  address?: string;
  /** Raw OSM `opening_hours` value, e.g. « Mo-Sa 12:00-23:00 ». */
  openingHours?: string[];
  phone?: string;
  website?: string;
  /** Cuisine, e.g. « french, wine ». */
  description?: string;
}

/** One Overpass request; overloaded instances answer `rate_limited` so the next one is tried. */
const requestOverpass = async (url: string, body: string): Promise<unknown> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OVERPASS_CLIENT_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: controller.signal,
    });
  } catch (error: unknown) {
    if (controller.signal.aborted) throw new OsmPlacesError('rate_limited', 'no answer in time');
    throw new OsmPlacesError('network', error instanceof Error ? error.message : undefined);
  } finally {
    clearTimeout(timer);
  }
  if (OVERLOAD_STATUSES.has(response.status)) {
    throw new OsmPlacesError('rate_limited', `HTTP ${response.status}`);
  }
  if (!response.ok) throw new OsmPlacesError('network', `HTTP ${response.status}`);
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new OsmPlacesError('invalid_response', 'body is not JSON');
  }
  // Overpass answers 200 with no element and a « runtime error » remark when its own timeout
  // or memory limit is hit: it is an overload, not an empty answer (never cached).
  const remark =
    typeof json === 'object' && json !== null ? (json as { remark?: unknown }).remark : undefined;
  if (typeof remark === 'string' && /runtime error|timed out|out of memory/i.test(remark)) {
    throw new OsmPlacesError('rate_limited', remark);
  }
  return json;
};

const detailsCache = createSessionMemoryCache<OsmPlaceDetails | 'not_found'>(
  CACHE_MAX_PLACES,
  CACHE_TTL_MS,
);
const backoff = createQuotaGuard(BACKOFF_MS);
const inFlight = new Map<string, Promise<OsmPlaceDetails | null>>();

/** Escapes a value for an Overpass QL string literal. */
const escapeQl = (value: string): string => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/**
 * Overpass QL query of the OSM element of a place: same name, around its position.
 *
 * @param name - name of the place
 * @param latitude - latitude of the place
 * @param longitude - longitude of the place
 * @returns the query text
 */
export function buildDetailsQuery(name: string, latitude: number, longitude: number): string {
  const around = `(around:${DETAILS_SEARCH_RADIUS_M},${latitude.toFixed(6)},${longitude.toFixed(6)})`;
  return `[out:json][timeout:${OVERPASS_TIMEOUT_S}];nwr${around}["name"="${escapeQl(name)}"];out tags 1;`;
}

const readTags = (body: unknown): Record<string, string> | null => {
  const elements =
    typeof body === 'object' && body !== null ? (body as { elements?: unknown }).elements : null;
  if (!Array.isArray(elements)) throw new OsmPlacesError('invalid_response', 'no elements');
  const first: unknown = elements[0];
  if (typeof first !== 'object' || first === null) return null;
  const tags = (first as { tags?: unknown }).tags;
  if (typeof tags !== 'object' || tags === null) return null;
  return Object.fromEntries(
    Object.entries(tags).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
};

/**
 * Turns OSM tags into card details.
 *
 * @param tags - tags of the OSM element
 * @returns the details found (address, hours, phone, website, cuisine)
 */
export function tagsToDetails(tags: Record<string, string>): OsmPlaceDetails {
  const address = formatAddress(tags);
  return {
    address: address === UNKNOWN_PLACE_ADDRESS ? undefined : address,
    openingHours: tags.opening_hours ? [tags.opening_hours] : undefined,
    phone: tags.phone ?? tags['contact:phone'],
    website: tags.website ?? tags['contact:website'],
    description: tags.cuisine ? tags.cuisine.split(';').join(', ') : undefined,
  };
}

/**
 * Address, opening hours, phone and website of an OSM place of the map, looked up when its
 * card opens (one small Overpass request, cached for the session; an overloaded instance makes
 * the next one be tried, and all requests pause for a minute when every instance is overloaded).
 *
 * @param placeId - map id of the place (cache key)
 * @param name - name of the place
 * @param latitude - latitude of the place
 * @param longitude - longitude of the place
 * @returns the details, or `null` when OSM has no element of that name there
 * @throws OsmPlacesError on failure (`rate_limited` during the pause)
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

  try {
    backoff.assertAvailable();
  } catch {
    throw new OsmPlacesError('rate_limited', 'pause after a refused request');
  }

  const body = `data=${encodeURIComponent(buildDetailsQuery(name, latitude, longitude))}`;
  const request = (async () => {
    let lastError = new OsmPlacesError('network', 'no Overpass instance answered');
    for (const url of OVERPASS_API_URLS) {
      try {
        const tags = readTags(await requestOverpass(url, body));
        const details = tags ? tagsToDetails(tags) : null;
        detailsCache.set(placeId, details ?? 'not_found');
        return details;
      } catch (error: unknown) {
        if (!(error instanceof OsmPlacesError) || error.kind === 'invalid_response') throw error;
        lastError = error;
      }
    }
    if (lastError.kind === 'rate_limited') backoff.reportQuotaExceeded();
    throw lastError;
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
