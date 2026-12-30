import { useEffect, useRef, useState } from 'react';
import { getPlaceSearchProvider } from '@/features/carte/services/placeSearch';
import { searchPlaces } from '@/features/carte/services/placeService';
import { useMapStore } from '@/features/carte/store/useMapStore';
import { MapRegion, PlaceItem, placeToPlaceItem } from '@/features/carte/types/carte';
import { mergeSearchHits } from '@/features/carte/utils/mergeSearchHits';
import { roundSearchBias } from '@/features/carte/utils/searchBias';

const SEARCH_DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;
const SEARCH_RADIUS_M = 50_000;
const MAX_RESULTS = 6;
/** Below this zoom the map shows a region or a country: its centre says nothing of the user. */
const MIN_NEARBY_ZOOM = 9;

export interface UsePlaceIdeasResult {
  places: PlaceItem[];
  isSearching: boolean;
}

/**
 * Places matching a text typed in an outing: Crazer's places and those of the map search
 * provider, around the user or where the map was last centred. A source that fails is left out: the
 * text itself can always be proposed.
 *
 * @param query - text typed
 * @param visibleRegion - region of the map on screen, if any: the search is then around it
 */
export const usePlaceIdeas = (
  query: string,
  visibleRegion: MapRegion | null = null,
): UsePlaceIdeasResult => {
  const [places, setPlaces] = useState<PlaceItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const text = query.trim();
  const visibleRef = useRef(visibleRegion);

  useEffect(() => {
    visibleRef.current = visibleRegion;
  }, [visibleRegion]);

  useEffect(() => {
    setPlaces([]);
    if (text.length < MIN_QUERY_LENGTH) {
      setIsSearching(false);
      return undefined;
    }
    setIsSearching(true);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const store = useMapStore.getState();
      const centerRegion = visibleRef.current ?? store.centerRegion;
      const userLocation = visibleRef.current ? null : store.userLocation;
      // The search service only gets the centre of the map, never the position of the user.
      const bias = roundSearchBias(centerRegion);
      const around = roundSearchBias(userLocation ?? centerRegion);
      const isNearby = userLocation !== null || centerRegion.zoomLevel >= MIN_NEARBY_ZOOM;
      const [crazer, remote] = await Promise.allSettled([
        searchPlaces({
          query: text,
          ...(isNearby
            ? { lat: around.latitude, lng: around.longitude, radius_m: SEARCH_RADIUS_M }
            : {}),
          max_results: MAX_RESULTS,
        }),
        getPlaceSearchProvider().search(text, bias, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      const hits = mergeSearchHits(
        [],
        crazer.status === 'fulfilled' ? crazer.value.map(placeToPlaceItem) : [],
        remote.status === 'fulfilled' ? remote.value : [],
      );
      setPlaces(
        hits.flatMap((hit) => (hit.kind === 'place' ? [hit.place] : [])).slice(0, MAX_RESULTS),
      );
      setIsSearching(false);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [text]);

  return { places, isSearching };
};
