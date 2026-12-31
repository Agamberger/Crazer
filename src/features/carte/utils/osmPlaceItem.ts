import { PlaceItem } from '../types/carte';
import { OsmPlaceDetails } from '../types/osm';
import { TILE_PLACE_ID_PREFIX } from './tilePois';

/**
 * Id under which the details of a place are looked up: the map id of its OSM element (a saved
 * place keeps it in `osmTileId`), else its own id (found again by name and position).
 *
 * @param place - place shown, or `null`
 * @returns the id, or `null` when the place is not an OSM place
 */
export const osmLookupIdOf = (place: PlaceItem | null): string | null => {
  if (!place) return null;
  if (place.id.startsWith(TILE_PLACE_ID_PREFIX) || place.source === 'osm') {
    return place.osmTileId ?? place.id;
  }
  return null;
};

/** The place completed with its OpenStreetMap details. */
export const applyOsmDetails = (place: PlaceItem, details: OsmPlaceDetails): PlaceItem => ({
  ...place,
  address: details.address ?? place.address,
  openingHours: details.openingHours ?? place.openingHours,
  phone: details.phone ?? place.phone,
  website: details.website ?? place.website,
  osmDetails: details,
});
