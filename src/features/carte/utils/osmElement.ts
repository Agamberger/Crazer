import { TILE_PLACE_ID_PREFIX } from '../constants';
import { OsmElementRef, OsmElementType } from '../types/osm';

/** Element type encoded in the last digit of an OpenMapTiles feature id. */
const TYPE_OF_ID_DIGIT: Readonly<Record<number, OsmElementType>> = {
  1: 'node',
  2: 'way',
  3: 'relation',
};

const ELEMENT_TYPES: readonly OsmElementType[] = ['node', 'way', 'relation'];

/**
 * OpenStreetMap element of a place read from the OpenFreeMap tiles. Their feature id is the
 * OSM id × 10 plus 1 (node), 2 (way) or 3 (relation).
 *
 * @param placeId - map id of the place (`osm-tile/18567387531`)
 * @returns the element (`node` 1856738753), or `null` when the id does not encode one
 *   (not a tile place, or a « name@lat,lng » id of a feature without id)
 */
export function osmElementOfTilePlaceId(placeId: string): OsmElementRef | null {
  if (!placeId.startsWith(TILE_PLACE_ID_PREFIX)) return null;
  const featureId = placeId.slice(TILE_PLACE_ID_PREFIX.length);
  if (!/^[1-9]\d{1,17}$/.test(featureId)) return null;
  const type = TYPE_OF_ID_DIGIT[Number(featureId.slice(-1))];
  const id = Number(featureId.slice(0, -1));
  if (!type || !Number.isSafeInteger(id) || id <= 0) return null;
  return { type, id };
}

/**
 * Narrows the type and id of an element of an Overpass answer.
 *
 * @param type - `type` field of the element
 * @param id - `id` field of the element
 * @returns the element, or `null` when it is not a node, way or relation with a positive id
 */
export function toOsmElementRef(type: unknown, id: unknown): OsmElementRef | null {
  const elementType = ELEMENT_TYPES.find((candidate) => candidate === type);
  if (!elementType || typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) {
    return null;
  }
  return { type: elementType, id };
}

/**
 * Cache key of an element.
 *
 * @param element - OSM element
 * @returns `node/1856738753`
 */
export const osmElementKey = (element: OsmElementRef): string => `${element.type}/${element.id}`;
