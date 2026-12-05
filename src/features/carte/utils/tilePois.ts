import { categoryOfOsmValue } from '../services/osmPlacesService';
import { PlaceItem, UNKNOWN_PLACE_ADDRESS } from '../types/carte';

/**
 * OpenStreetMap places of interest read from the OpenFreeMap vector tiles already loaded by
 * the map (OpenMapTiles `poi` layer): no API call, no quota.
 */
export interface TilePoi {
  /** Stable id: the tile feature id, or « name@lat,lng » when the tile gives none. */
  id: string;
  name: string;
  /** OSM value of the place (`restaurant`, `pub`, `museum`…, the tile `subclass`). */
  kind: string;
  latitude: number;
  longitude: number;
  /** Importance of the place in its tile area (`rank` of the tile, 1 = most important). */
  rank?: number;
  /** Read around the screen, ahead of a move: kept after the places on screen. */
  isOffscreen?: boolean;
}

/** Vector source and source layer of the OpenFreeMap styles holding the places. */
export const TILE_POIS_SOURCE = 'openmaptiles';
export const TILE_POIS_SOURCE_LAYER = 'poi';
/** Invisible layer added to every style so the place features are loaded and queryable. */
export const TILE_POIS_LAYER_ID = 'crazer-tile-pois';
/** Places are read from neighbourhood zoom only. */
export const TILE_POIS_MIN_ZOOM = 14;
/** Maximum number of tile places shown at once, after the category filter. */
export const MAX_TILE_POIS = 300;
/** Places are also read this far around the screen (share of its size on each side). */
export const TILE_POIS_AHEAD_RATIO = 0.5;
/** Safety limit of the places read from the visible tiles (most important first). */
export const MAX_TILE_POIS_READ = 3000;
/** Id prefix of the places read from the tiles. */
export const TILE_PLACE_ID_PREFIX = 'osm-tile/';
/** Message sent by the web map frame with the places of the visible tiles. */
export const LEAFLET_POIS_MESSAGE = 'TILE_POIS';

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const readString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

/**
 * Narrows one place sent by the web map frame.
 *
 * @param value - `{ id, name, kind, lat, lng, rank?, offscreen? }` object of the message
 * @returns the place, or `null` when a field is missing
 */
const parseFramePoi = (value: unknown): TilePoi | null => {
  if (typeof value !== 'object' || value === null) return null;
  const { id, name, kind, lat, lng, rank, offscreen } = value as Record<string, unknown>;
  const poiId = readString(id);
  const poiName = readString(name);
  const poiKind = readString(kind);
  if (!poiId || !poiName || !poiKind || !isFiniteNumber(lat) || !isFiniteNumber(lng)) return null;
  const poi: TilePoi = { id: poiId, name: poiName, kind: poiKind, latitude: lat, longitude: lng };
  if (isFiniteNumber(rank)) poi.rank = rank;
  if (offscreen === true) poi.isOffscreen = true;
  return poi;
};

/**
 * Extracts the tile places of a message of the web map frame.
 *
 * @param data - raw `postMessage` data
 * @returns the places, or `null` when the message is not a tile places message
 */
export function parseLeafletPois(data: unknown): TilePoi[] | null {
  if (typeof data !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(data);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { type, pois } = parsed as { type?: unknown; pois?: unknown };
    if (type !== LEAFLET_POIS_MESSAGE || !Array.isArray(pois)) return null;
    return pois.map(parseFramePoi).filter((poi): poi is TilePoi => poi !== null);
  } catch {
    return null;
  }
}

/**
 * Converts a GeoJSON feature returned by native MapLibre (`queryRenderedFeatures`).
 *
 * @param feature - feature of the tile places layer
 * @returns the place, or `null` when it has no name, kind or point geometry
 */
export function parseTilePoiFeature(feature: unknown): TilePoi | null {
  if (typeof feature !== 'object' || feature === null) return null;
  const { id, properties, geometry } = feature as Record<string, unknown>;
  const props = (typeof properties === 'object' && properties !== null ? properties : {}) as Record<
    string,
    unknown
  >;
  const geo = (typeof geometry === 'object' && geometry !== null ? geometry : {}) as Record<
    string,
    unknown
  >;
  const name = readString(props.name);
  const kind = readString(props.subclass) ?? readString(props.class);
  const coordinates = Array.isArray(geo.coordinates) ? geo.coordinates : [];
  const [longitude, latitude] = coordinates;
  if (
    geo.type !== 'Point' ||
    !name ||
    !kind ||
    !isFiniteNumber(latitude) ||
    !isFiniteNumber(longitude)
  ) {
    return null;
  }
  const poiId =
    typeof id === 'number' || typeof id === 'string'
      ? String(id)
      : `${name}@${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  const poi: TilePoi = { id: poiId, name, kind, latitude, longitude };
  return isFiniteNumber(props.rank) ? { ...poi, rank: props.rank } : poi;
}

const rankOf = (poi: TilePoi): number => poi.rank ?? Number.POSITIVE_INFINITY;
const offscreenOrder = (poi: TilePoi): number => (poi.isOffscreen ? 1 : 0);

/**
 * Orders places on screen first, then by importance (tile rank, then id): the cap keeps what
 * is seen, and the same places stay kept after a small move when there are more than
 * `MAX_TILE_POIS`.
 */
const byImportance = (a: TilePoi, b: TilePoi): number =>
  offscreenOrder(a) - offscreenOrder(b) || rankOf(a) - rankOf(b) || a.id.localeCompare(b.id);

/**
 * Map places from tile places: only the kinds Crazer shows (restos, bars, culture,
 * activities, nature), duplicates (same feature in several tiles) removed, the places on
 * screen first, then the most important. Not capped here: `capTilePlaces` applies the limit after the category filter.
 *
 * @param pois - places read from the tiles
 * @returns the places; the id is `osm-tile/<id>` (saved as source `osm` when used)
 */
export function tilePoisToPlaces(pois: readonly TilePoi[]): PlaceItem[] {
  const seen = new Set<string>();
  const places: PlaceItem[] = [];
  for (const poi of [...pois].sort(byImportance)) {
    const category = categoryOfOsmValue(poi.kind);
    const id = `${TILE_PLACE_ID_PREFIX}${poi.id}`;
    if (!category || seen.has(id)) continue;
    seen.add(id);
    places.push({
      id,
      title: poi.name,
      category,
      latitude: poi.latitude,
      longitude: poi.longitude,
      address: UNKNOWN_PLACE_ADDRESS,
      rating: 0,
      reviewsCount: 0,
    });
  }
  return places;
}

/**
 * Keeps at most `max` tile places, the first ones (the most important, as ordered by
 * `tilePoisToPlaces`). Crazer and Google places and the selected place are always kept.
 *
 * @param places - places of the map, already filtered by category
 * @param selectedPlaceId - selected place, kept even beyond the limit
 * @param max - maximum number of tile places
 * @returns the places, in their order
 */
export function capTilePlaces(
  places: readonly PlaceItem[],
  selectedPlaceId: string | null,
  max: number = MAX_TILE_POIS,
): PlaceItem[] {
  let tileCount = 0;
  return places.filter((place) => {
    if (!place.id.startsWith(TILE_PLACE_ID_PREFIX) || place.id === selectedPlaceId) return true;
    tileCount += 1;
    return tileCount <= max;
  });
}
