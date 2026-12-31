import { UNKNOWN_PLACE_ADDRESS } from '../../types/carte';
import { OsmElementRef, OsmElementType } from '../../types/osm';
import { AddressHit, PlaceSearchHit, SearchBias } from '../../types/placeSearch';
import { osmElementKey, tilePlaceIdOfOsmElement } from '../../utils/osmElement';
import { roundSearchBias } from '../../utils/searchBias';
import { appIdentityHeaders } from '../appIdentity';
import { categoryOfOsmTags } from '../osmPlacesService';
import { parsePhotonAddresses } from './photonAddresses';
import {
  addressOf,
  isRecord,
  joinParts,
  readCoordinates,
  readFeatures,
  readString,
} from './photonFeature';
import { PlaceSearchError, PlaceSearchProvider } from './placeSearchProvider';

/** Public Photon instance (komoot), meant for search-as-you-type, « fair use ». */
export const DEFAULT_PHOTON_URL = 'https://photon.komoot.io';
export const PHOTON_RESULT_LIMIT = 10;
export const PHOTON_TIMEOUT_MS = 6000;
const ADDRESS_LAYERS = ['house', 'street'];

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
  const seen = new Set<string>();
  const hits: PlaceSearchHit[] = [];
  for (const feature of readFeatures(body)) {
    const parsed = hitOf(feature);
    if (!parsed || seen.has(parsed.key)) continue;
    seen.add(parsed.key);
    hits.push(parsed.hit);
  }
  return hits;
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
  /** Body of the answer to a search, among some kinds of results only when `layers` says so. */
  const request = async (
    query: string,
    bias: SearchBias,
    signal: AbortSignal,
    layers: ReadonlyArray<string> = [],
  ): Promise<unknown> => {
    const coarseBias = roundSearchBias(bias);
    const params = new URLSearchParams({
      q: query,
      lat: String(coarseBias.latitude),
      lon: String(coarseBias.longitude),
      lang: 'fr',
      limit: String(PHOTON_RESULT_LIMIT),
    });
    layers.forEach((layer) => params.append('layer', layer));
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), PHOTON_TIMEOUT_MS);
    const abortOnCaller = () => timeout.abort();
    signal.addEventListener('abort', abortOnCaller);
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/?${params.toString()}`, {
        headers: appIdentityHeaders(),
        signal: timeout.signal,
      });
      if (!response.ok) throw new PlaceSearchError(`Photon HTTP ${response.status}`);
      return await response.json();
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
    search: async (query, bias, signal): Promise<PlaceSearchHit[]> =>
      parsePhotonResponse(await request(query, bias, signal)),
    searchAddresses: async (query, bias, signal): Promise<AddressHit[]> =>
      parsePhotonAddresses(await request(query, bias, signal, ADDRESS_LAYERS), query),
  };
}
