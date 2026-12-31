import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDebouncedCallback } from '@/shared/hooks';
import { fetchNearbyPlaces } from '../services/placeService';
import { PlaceItem, placeToPlaceItem } from '../types/carte';
import { MapVisibleArea } from '../utils/leafletMap';
import { mergeOsmPlaces } from '../utils/placeMerge';
import { AREA_DEBOUNCE_MS, AREA_MAX_RESULTS, areaRadius } from '../utils/visibleArea';

export interface UseAreaPlacesResult {
  /** Every place of the area: to filter, then to cap with `capTilePlaces`. */
  places: PlaceItem[];
  /** Loads Crazer's places of an area, once the map has stopped moving. */
  loadArea: (area: MapVisibleArea) => void;
  /** Shows the OpenStreetMap places read from the visible tiles. */
  showTilePlaces: (places: PlaceItem[]) => void;
}

/**
 * Places of a map of its own, which leaves those of the map tab (`useMapStore`) as they are. When
 * Crazer's places cannot be loaded, those of OpenStreetMap stay.
 */
export const useAreaPlaces = (): UseAreaPlacesResult => {
  const [saved, setSaved] = useState<PlaceItem[]>([]);
  const [tilePlaces, showTilePlaces] = useState<PlaceItem[]>([]);
  const lastRequest = useRef(0);

  useEffect(
    () => () => {
      lastRequest.current += 1;
    },
    [],
  );

  const load = useCallback(async (area: MapVisibleArea) => {
    lastRequest.current += 1;
    const request = lastRequest.current;
    try {
      const found = await fetchNearbyPlaces(
        area.latitude,
        area.longitude,
        areaRadius(area),
        undefined,
        AREA_MAX_RESULTS,
      );
      if (request === lastRequest.current) setSaved(found.map(placeToPlaceItem));
    } catch {
      return;
    }
  }, []);
  const { run: loadArea } = useDebouncedCallback(load, AREA_DEBOUNCE_MS);

  const places = useMemo(() => mergeOsmPlaces(saved, tilePlaces), [saved, tilePlaces]);
  return { places, loadArea, showTilePlaces };
};
