import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, TextInput } from 'react-native';
import { getPlaceSearchProvider, PlaceSearchError } from '../services/placeSearch';
import { searchPlaces } from '../services/placeService';
import { useMapStore } from '../store/useMapStore';
import { PlaceItem, placeToPlaceItem } from '../types/carte';
import { PlaceSearchHit, SearchBias } from '../types/placeSearch';
import { mergeSearchHits, searchLoadedPlaces } from '../utils/mergeSearchHits';
import { nearbyRadiusDegrees, roundSearchBias, SEARCH_BIAS_DECIMALS } from '../utils/searchBias';

const SEARCH_DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;
const CRAZER_SEARCH_RADIUS_M = 50_000;
const CRAZER_MAX_RESULTS = 6;
const MAX_CACHED_QUERIES = 30;
const SEARCH_ERROR_MESSAGE = 'Recherche indisponible. Réessaie dans un instant.';

const toUserMessage = (error: unknown): string =>
  error instanceof PlaceSearchError ? error.userMessage : SEARCH_ERROR_MESSAGE;

const cacheKeyOf = (query: string, bias: SearchBias): string =>
  `${query.trim().toLowerCase()}@${bias.latitude.toFixed(SEARCH_BIAS_DECIMALS)},${bias.longitude.toFixed(SEARCH_BIAS_DECIMALS)}~${nearbyRadiusDegrees(bias.zoomLevel).toFixed(1)}`;

/**
 * Search of the map search bar, bound to `useMapStore.searchQuery`: the places already on the
 * map, Crazer's places and the OpenStreetMap places and areas of the search provider (never
 * Google). Typing is debounced (300 ms, 2 characters min), stale answers are ignored and each
 * text is remembered for the session. Choosing a place gives it to `onSelectPlace`; an area
 * (town, district, street) only gives its position to `onSelectArea`. When the provider fails
 * the other sources still answer; only when nothing answers is `searchError` set (French
 * message).
 *
 * @param onSelectPlace - receives the chosen place, to select it on the map
 * @param onSelectArea - receives the position of the chosen area, to move the map there
 * @returns the state of the search and the handlers of the search bar
 */
export function usePlaceSearch(
  onSelectPlace: (place: PlaceItem) => void,
  onSelectArea: (latitude: number, longitude: number) => void,
) {
  const searchQuery = useMapStore((state) => state.searchQuery);
  const setSearchQuery = useMapStore((state) => state.setSearchQuery);

  const [hits, setHits] = useState<PlaceSearchHit[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const justSelectedRef = useRef(false);
  const cacheRef = useRef(new Map<string, PlaceSearchHit[]>());

  useEffect(() => {
    if (justSelectedRef.current) return undefined;
    if (searchQuery.trim().length < MIN_QUERY_LENGTH) {
      setHits([]);
      setIsDropdownVisible(false);
      setIsSearching(false);
      setSearchError(null);
      return undefined;
    }
    if (!isFocused) return undefined;

    const { centerRegion } = useMapStore.getState();
    const bias: SearchBias = {
      ...roundSearchBias(centerRegion),
      zoomLevel: centerRegion.zoomLevel,
    };
    const cacheKey = cacheKeyOf(searchQuery, bias);
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setHits(cached);
      setIsDropdownVisible(cached.length > 0);
      setIsSearching(false);
      setSearchError(null);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const { places } = useMapStore.getState();
      setIsSearching(true);
      setSearchError(null);
      const [crazer, remote] = await Promise.allSettled([
        searchPlaces({
          query: searchQuery,
          lat: bias.latitude,
          lng: bias.longitude,
          radius_m: CRAZER_SEARCH_RADIUS_M,
          max_results: CRAZER_MAX_RESULTS,
        }),
        getPlaceSearchProvider().search(searchQuery, bias, controller.signal),
      ]);
      if (controller.signal.aborted) return;

      const merged = mergeSearchHits(
        searchLoadedPlaces(places, searchQuery),
        crazer.status === 'fulfilled' ? crazer.value.map(placeToPlaceItem) : [],
        remote.status === 'fulfilled' ? remote.value : [],
      );
      const isAnswered = crazer.status === 'fulfilled' || remote.status === 'fulfilled';
      if (isAnswered) {
        if (cacheRef.current.size >= MAX_CACHED_QUERIES) {
          cacheRef.current.delete(cacheRef.current.keys().next().value as string);
        }
        cacheRef.current.set(cacheKey, merged);
      }
      setHits(merged);
      setIsDropdownVisible(merged.length > 0 && !justSelectedRef.current);
      if (!isAnswered && remote.status === 'rejected') setSearchError(toUserMessage(remote.reason));
      setIsSearching(false);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [searchQuery, isFocused]);

  const handleFocus = useCallback(() => {
    setIsFocused(true);
    justSelectedRef.current = false;
    if (hits.length > 0 && searchQuery.trim().length >= MIN_QUERY_LENGTH) {
      setIsDropdownVisible(true);
    }
  }, [hits.length, searchQuery]);

  const handleSelectHit = (hit: PlaceSearchHit) => {
    justSelectedRef.current = true;
    setIsFocused(false);
    setIsDropdownVisible(false);
    setIsSearching(false);
    setSearchError(null);
    inputRef.current?.blur();
    Keyboard.dismiss();

    if (hit.kind === 'place') {
      setSearchQuery(hit.place.title);
      onSelectPlace(hit.place);
    } else {
      setSearchQuery(hit.name);
      onSelectArea(hit.latitude, hit.longitude);
    }
  };

  const handleChangeText = (text: string) => {
    justSelectedRef.current = false;
    setIsFocused(true);
    setSearchQuery(text);
  };

  const handleClear = () => {
    setHits([]);
    setIsDropdownVisible(false);
    setSearchError(null);
  };

  return {
    inputRef,
    searchQuery,
    hits,
    isSearching,
    isDropdownVisible,
    searchError,
    handleFocus,
    handleChangeText,
    handleClear,
    handleSelectHit,
  };
}
