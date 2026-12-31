import { useEffect, useRef, useState } from 'react';
import { fetchOsmPlaceDetails } from '../services/osmPlacesService';
import { useMapStore } from '../store/useMapStore';
import { PlaceItem, UNKNOWN_PLACE_ADDRESS } from '../types/carte';
import { applyOsmDetails, osmLookupIdOf } from '../utils/osmPlaceItem';

/** Address shown for a tile place until its details are known. */
export const UNKNOWN_OSM_ADDRESS = UNKNOWN_PLACE_ADDRESS;

/** Status of the details of the selected OpenStreetMap place. */
export type OsmDetailsStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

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
        setPlaces(
          places.map((item) => (item.id === placeId ? applyOsmDetails(item, details) : item)),
        );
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
