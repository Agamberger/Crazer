import { useMemo } from 'react';
import { useMapStore } from '../store/useMapStore';
import { PlaceItem } from '../types/carte';

/**
 * Places shown on the map: filtered by category, then the tile places capped
 * (`getFilteredPlaces`). Subscribes to the places, the category and the selection, so the map
 * is redrawn as soon as one of them changes.
 *
 * @returns the places to draw on the map
 */
export function useFilteredPlaces(): PlaceItem[] {
  const places = useMapStore((state) => state.places);
  const selectedCategory = useMapStore((state) => state.selectedCategory);
  const selectedPlaceId = useMapStore((state) => state.selectedPlaceId);
  const getFilteredPlaces = useMapStore((state) => state.getFilteredPlaces);

  return useMemo(
    () => getFilteredPlaces(),
    // getFilteredPlaces reads these values from the store: they trigger the recomputation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [places, selectedCategory, selectedPlaceId, getFilteredPlaces],
  );
}
