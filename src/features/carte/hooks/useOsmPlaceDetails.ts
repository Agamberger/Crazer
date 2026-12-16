import { useEffect, useRef, useState } from 'react';
import { fetchOsmPlaceDetails, OsmPlaceDetails } from '../services/osmPlacesService';
import { useMapStore } from '../store/useMapStore';
import { PlaceItem, UNKNOWN_PLACE_ADDRESS } from '../types/carte';
import { TILE_PLACE_ID_PREFIX } from '../utils/tilePois';

/** Address shown for a tile place until its details are known. */
export const UNKNOWN_OSM_ADDRESS = UNKNOWN_PLACE_ADDRESS;

/** Status of the details of the selected OpenStreetMap place. */
export type OsmDetailsStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

const applyDetails = (place: PlaceItem, details: OsmPlaceDetails): PlaceItem => ({
  ...place,
  address: details.address ?? place.address,
  openingHours: details.openingHours ?? place.openingHours,
  phone: details.phone ?? place.phone,
  website: details.website ?? place.website,
  osmDetails: details,
});

/**
 * Id under which the details of a place are looked up: the map id of its OSM element (a saved
 * place keeps it in `osmTileId`), else its own id (found again by name and position).
 *
 * @param place - place selected on the map, or `null`
 * @returns the id, or `null` when the place is not an OSM place
 */
const osmLookupIdOf = (place: PlaceItem | null): string | null => {
  if (!place) return null;
  if (place.id.startsWith(TILE_PLACE_ID_PREFIX) || place.source === 'osm') {
    return place.osmTileId ?? place.id;
  }
  return null;
};

/**
 * Completes the selected OpenStreetMap place with its OSM details (address, hours, contact,
 * social links, facts) when its card opens: read from Crazer's shared cache, else from
 * Overpass (see `fetchOsmPlaceDetails`). A place read from the map tiles only has a name and a
 * kind; a place saved in Crazer only keeps its name, position and OSM id (the rest is ODbL
 * data kept in the shared cache), so it is found again by its name and position. The
 * selected place keeps the details when the map reloads the places.
 *
 * @param place - place selected on the map, or `null`
 * @returns the status of the details
 */
export function useOsmPlaceDetails(place: PlaceItem | null): OsmDetailsStatus {
  const [status, setStatus] = useState<OsmDetailsStatus>('idle');
  const statusPlaceIdRef = useRef<string | null>(null);
  const lookupId = osmLookupIdOf(place);
  const placeId = lookupId ? (place?.id ?? null) : null;
  const needsDetails = lookupId !== null && place?.osmDetails === undefined;
  const title = place?.title ?? '';
  const latitude = place?.latitude ?? 0;
  const longitude = place?.longitude ?? 0;

  useEffect(() => {
    if (!lookupId || !placeId || !needsDetails) {
      if (statusPlaceIdRef.current !== placeId) {
        statusPlaceIdRef.current = null;
        setStatus('idle');
      }
      return undefined;
    }
    let isCurrent = true;
    statusPlaceIdRef.current = placeId;
    setStatus('loading');
    fetchOsmPlaceDetails(lookupId, title, latitude, longitude)
      .then((details) => {
        if (!isCurrent) return;
        if (!details) {
          setStatus('unavailable');
          return;
        }
        setStatus('ready');
        const { places, setPlaces } = useMapStore.getState();
        setPlaces(places.map((item) => (item.id === placeId ? applyDetails(item, details) : item)));
      })
      .catch(() => {
        if (isCurrent) setStatus('unavailable');
      });
    return () => {
      isCurrent = false;
    };
  }, [lookupId, placeId, needsDetails, title, latitude, longitude]);

  return status;
}
