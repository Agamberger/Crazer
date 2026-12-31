import { OsmElementRef, OsmTags } from '../types/osm';
import { toOsmElementRef } from '../utils/osmElement';
import { appIdentityHeaders } from './appIdentity';

/**
 * Public Overpass API instances (OpenStreetMap data, ODbL — credited on the map and the place
 * sheets), in order: the next one is tried when one is overloaded, broken or silent.
 */
export const OVERPASS_API_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
] as const;
const OVERPASS_TIMEOUT_S = 25;
/** Radius around a tile place in which its OSM element is looked up by name (m). */
export const DETAILS_SEARCH_RADIUS_M = 60;
/** HTTP statuses of an overloaded or rate-limiting Overpass instance. */
const OVERLOAD_STATUSES = new Set([429, 502, 503, 504]);
/** Time after which an instance that does not answer is abandoned for the next one (ms). */
export const OVERPASS_CLIENT_TIMEOUT_MS = 20 * 1000;

/** Why loading OSM places failed. */
export class OsmPlacesError extends Error {
  readonly kind: 'rate_limited' | 'network' | 'invalid_response';

  constructor(kind: OsmPlacesError['kind'], detail?: string) {
    super(detail ? `[osm:${kind}] ${detail}` : `[osm:${kind}]`);
    this.name = 'OsmPlacesError';
    this.kind = kind;
  }
}

/** How the OSM element of a place is found: by its id, or by its name around its position. */
export type OsmLookup = { element: OsmElementRef } | { name: string };

/** OSM element found by Overpass, with the municipality it lies in. */
export interface OverpassPlace {
  element: OsmElementRef;
  tags: OsmTags;
  /** Name of the municipality (`admin_level=8` boundary) around the place, when known. */
  city?: string;
}

/** Escapes a value for an Overpass QL string literal. */
const escapeQl = (value: string): string => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/**
 * Overpass QL query of the OSM element of a place (by id, or same name around its position),
 * followed by the municipality around it (its city when the tags give none).
 *
 * @param lookup - element id, or name of the place
 * @param latitude - latitude of the place
 * @param longitude - longitude of the place
 * @returns the query text
 */
export function buildDetailsQuery(lookup: OsmLookup, latitude: number, longitude: number): string {
  const position = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  const place =
    'element' in lookup
      ? `${lookup.element.type}(${lookup.element.id})`
      : `nwr(around:${DETAILS_SEARCH_RADIUS_M},${position})["name"="${escapeQl(lookup.name)}"]`;
  const municipality = `is_in(${position})->.a;area.a["boundary"="administrative"]["admin_level"="8"]`;
  return `[out:json][timeout:${OVERPASS_TIMEOUT_S}];${place};out tags 1;${municipality};out tags 1;`;
}

/**
 * One Overpass request. An overloaded instance answers `rate_limited`, a broken one (HTML or
 * non-JSON body, e.g. « runtime error » page) `invalid_response`: the caller tries the next.
 *
 * @param url - Overpass instance
 * @param query - Overpass QL query
 * @returns the JSON body
 * @throws OsmPlacesError when the instance cannot answer
 */
export async function requestOverpass(url: string, query: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OVERPASS_CLIENT_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        ...appIdentityHeaders(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `data=${encodeURIComponent(query)}`,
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
}

const readStringTags = (value: unknown): Record<string, string> | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
};

/**
 * Reads the place and its municipality in an Overpass answer of `buildDetailsQuery`.
 *
 * @param body - JSON body
 * @returns the place, or `null` when OSM has no such element
 * @throws OsmPlacesError (`invalid_response`) when the body has no element list
 */
export function readOverpassPlace(body: unknown): OverpassPlace | null {
  const elements =
    typeof body === 'object' && body !== null ? (body as { elements?: unknown }).elements : null;
  if (!Array.isArray(elements)) throw new OsmPlacesError('invalid_response', 'no elements');
  let place: OverpassPlace | null = null;
  let city: string | undefined;
  for (const item of elements) {
    if (typeof item !== 'object' || item === null) continue;
    const { type, id, tags } = item as { type?: unknown; id?: unknown; tags?: unknown };
    const stringTags = readStringTags(tags);
    if (!stringTags) continue;
    const element = toOsmElementRef(type, id);
    if (element && !place) place = { element, tags: stringTags };
    if (type === 'area' && !city && stringTags.name) city = stringTags.name;
  }
  return place && city ? { ...place, city } : place;
}

/**
 * Looks a place up on the public Overpass instances, one after the other.
 *
 * @param lookup - element id, or name of the place
 * @param latitude - latitude of the place
 * @param longitude - longitude of the place
 * @returns the place, or `null` when OSM has no such element
 * @throws OsmPlacesError when no instance answered: `rate_limited` when one was overloaded
 */
export async function lookUpOverpassPlace(
  lookup: OsmLookup,
  latitude: number,
  longitude: number,
): Promise<OverpassPlace | null> {
  const query = buildDetailsQuery(lookup, latitude, longitude);
  let failure: OsmPlacesError | null = null;
  for (const url of OVERPASS_API_URLS) {
    try {
      return readOverpassPlace(await requestOverpass(url, query));
    } catch (error: unknown) {
      if (!(error instanceof OsmPlacesError)) throw error;
      if (failure?.kind !== 'rate_limited') failure = error;
    }
  }
  throw failure ?? new OsmPlacesError('network', 'no Overpass instance answered');
}
