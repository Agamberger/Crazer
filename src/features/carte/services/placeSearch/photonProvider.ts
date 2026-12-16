import { UNKNOWN_PLACE_ADDRESS } from '../../types/carte';
import { OsmElementRef, OsmElementType } from '../../types/osm';
import { LocationSuggestion, PlaceSearchHit, SearchBias } from '../../types/placeSearch';
import { osmElementKey, tilePlaceIdOfOsmElement } from '../../utils/osmElement';
import { roundSearchBias } from '../../utils/searchBias';
import { categoryOfOsmTags } from '../osmPlacesService';
import { PlaceSearchError, PlaceSearchProvider } from './placeSearchProvider';

/** Public Photon instance (komoot), meant for search-as-you-type, « fair use ». */
export const DEFAULT_PHOTON_URL = 'https://photon.komoot.io';
export const PHOTON_RESULT_LIMIT = 10;
export const PHOTON_TIMEOUT_MS = 6000;

type JsonRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;

const ELEMENT_TYPE_OF_LETTER: Readonly<Record<string, OsmElementType>> = {
  N: 'node',
  W: 'way',
  R: 'relation',
};

/** Photon `type`s that are areas to move to rather than places. */
const AREA_TYPES: ReadonlySet<string> = new Set([
  'city',
  'district',
  'locality',
  'street',
  'county',
  'state',
]);

const readCoordinates = (geometry: unknown): { latitude: number; longitude: number } | null => {
  if (!isRecord(geometry) || !Array.isArray(geometry.coordinates)) return null;
  const [longitude, latitude] = geometry.coordinates;
  if (typeof longitude !== 'number' || typeof latitude !== 'number') return null;
  const isValid =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;
  return isValid ? { latitude, longitude } : null;
};

const joinParts = (parts: readonly (string | undefined)[]): string | undefined => {
  const text = parts.filter(Boolean).join(', ');
  return text.length > 0 ? text : undefined;
};

const addressOf = (properties: JsonRecord): string | undefined => {
  const street = joinParts([
    [readString(properties.housenumber), readString(properties.street)].filter(Boolean).join(' ') ||
      undefined,
  ]);
  const locality = [readString(properties.postcode), readString(properties.city)]
    .filter(Boolean)
    .join(' ');
  return joinParts([street, locality || undefined]);
};

const hitOf = (feature: unknown): { hit: PlaceSearchHit; key: string } | null => {
  if (!isRecord(feature) || !isRecord(feature.properties)) return null;
  const properties = feature.properties;
  const position = readCoordinates(feature.geometry);
  const name = readString(properties.name);
  const osmKey = readString(properties.osm_key);
  const osmValue = readString(properties.osm_value);
  const osmId = properties.osm_id;
  const letter = readString(properties.osm_type);
  const type = letter ? ELEMENT_TYPE_OF_LETTER[letter] : undefined;
  if (!position || !name || !osmKey || !osmValue || !type) return null;
  if (typeof osmId !== 'number' || !Number.isSafeInteger(osmId) || osmId <= 0) return null;

  const element: OsmElementRef = { type, id: osmId };
  const key = osmElementKey(element);
  const category = categoryOfOsmTags({ [osmKey]: osmValue });
  const address = addressOf(properties);

  if (category) {
    return {
      key,
      hit: {
        kind: 'place',
        place: {
          id: tilePlaceIdOfOsmElement(element),
          title: name,
          category,
          ...position,
          address: address ?? UNKNOWN_PLACE_ADDRESS,
          rating: 0,
          reviewsCount: 0,
        },
      },
    };
  }
  if (AREA_TYPES.has(readString(properties.type) ?? '')) {
    const region = joinParts([readString(properties.city), readString(properties.state)]);
    return {
      key,
      hit: {
        kind: 'area',
        key,
        name,
        subtitle: properties.type === 'street' ? addressOf(properties) : region,
        ...position,
      },
    };
  }
  return null;
};

/**
 * Narrows a Photon GeoJSON answer to search hits: places Crazer shows (restaurants, bars…)
 * and areas (towns, districts, streets); other results are dropped. Photon gives one result
 * per matching tag, so an OSM element is kept once.
 *
 * @param body - JSON body of the answer
 * @returns the hits, in Photon's order
 * @throws PlaceSearchError when the body is not a GeoJSON feature collection
 */
export function parsePhotonResponse(body: unknown): PlaceSearchHit[] {
  if (!isRecord(body) || !Array.isArray(body.features)) {
    throw new PlaceSearchError('Photon answer is not a feature collection');
  }
  const seen = new Set<string>();
  const hits: PlaceSearchHit[] = [];
  for (const feature of body.features) {
    const parsed = hitOf(feature);
    if (!parsed || seen.has(parsed.key)) continue;
    seen.add(parsed.key);
    hits.push(parsed.hit);
  }
  return hits;
}

/** Prefix of the map id of an address (or any non-categorised element) picked from Photon. */
export const ADDRESS_PLACE_ID_PREFIX = 'address-';

const suggestionOf = (feature: unknown): LocationSuggestion | null => {
  if (!isRecord(feature) || !isRecord(feature.properties)) return null;
  const properties = feature.properties;
  const position = readCoordinates(feature.geometry);
  const osmKey = readString(properties.osm_key);
  const osmValue = readString(properties.osm_value);
  const osmId = properties.osm_id;
  const letter = readString(properties.osm_type);
  const type = letter ? ELEMENT_TYPE_OF_LETTER[letter] : undefined;
  if (!position || !osmKey || !osmValue || !type) return null;
  if (typeof osmId !== 'number' || !Number.isSafeInteger(osmId) || osmId <= 0) return null;

  const element: OsmElementRef = { type, id: osmId };
  const key = osmElementKey(element);
  const name = readString(properties.name);
  const streetLine = [readString(properties.housenumber), readString(properties.street)]
    .filter(Boolean)
    .join(' ');
  const title = name ?? (streetLine || undefined);
  if (!title) return null;
  const address = addressOf(properties);
  const category = categoryOfOsmTags({ [osmKey]: osmValue });

  return {
    key,
    place: {
      id: category ? tilePlaceIdOfOsmElement(element) : `${ADDRESS_PLACE_ID_PREFIX}${key}`,
      title,
      category: category ?? 'all',
      ...position,
      address: address ?? UNKNOWN_PLACE_ADDRESS,
      rating: 0,
      reviewsCount: 0,
    },
  };
};

/**
 * Narrows a Photon GeoJSON answer to location suggestions: every result with a position and a
 * name or a street (places, addresses, streets, towns…). A place Crazer shows keeps the id the
 * map tiles give it; anything else gets an `address-<element>` id and the « all » category.
 * An OSM element is kept once.
 *
 * @param body - JSON body of the answer
 * @returns the suggestions, in Photon's order
 * @throws PlaceSearchError when the body is not a GeoJSON feature collection
 */
export function parsePhotonSuggestions(body: unknown): LocationSuggestion[] {
  if (!isRecord(body) || !Array.isArray(body.features)) {
    throw new PlaceSearchError('Photon answer is not a feature collection');
  }
  const seen = new Set<string>();
  const suggestions: LocationSuggestion[] = [];
  for (const feature of body.features) {
    const suggestion = suggestionOf(feature);
    if (!suggestion || seen.has(suggestion.key)) continue;
    seen.add(suggestion.key);
    suggestions.push(suggestion);
  }
  return suggestions;
}

/**
 * Search provider backed by Photon (OpenStreetMap geocoder for search-as-you-type).
 *
 * The map centre is sent rounded to 2 decimals (about 1 km): Photon is a third-party service.
 *
 * @param baseUrl - Photon instance, the public one by default
 * @returns the provider
 */
export function createPhotonProvider(baseUrl: string = DEFAULT_PHOTON_URL): PlaceSearchProvider {
  const query = async <T>(
    text: string,
    bias: SearchBias,
    signal: AbortSignal,
    parse: (body: unknown) => T,
  ): Promise<T> => {
    const coarseBias = roundSearchBias(bias);
    const params = new URLSearchParams({
      q: text,
      lat: String(coarseBias.latitude),
      lon: String(coarseBias.longitude),
      lang: 'fr',
      limit: String(PHOTON_RESULT_LIMIT),
    });
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), PHOTON_TIMEOUT_MS);
    const abortOnCaller = () => timeout.abort();
    signal.addEventListener('abort', abortOnCaller);
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/?${params.toString()}`, {
        signal: timeout.signal,
      });
      if (!response.ok) throw new PlaceSearchError(`Photon HTTP ${response.status}`);
      return parse(await response.json());
    } catch (error: unknown) {
      if (error instanceof PlaceSearchError) throw error;
      if (signal.aborted) throw error;
      throw new PlaceSearchError(error instanceof Error ? error.message : 'Photon unreachable');
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abortOnCaller);
    }
  };

  return {
    id: 'photon',
    search: (text, bias, signal) => query(text, bias, signal, parsePhotonResponse),
    suggest: (text, bias, signal) => query(text, bias, signal, parsePhotonSuggestions),
  };
}
