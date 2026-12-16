import { useEffect, useState } from 'react';
import { getPlaceSearchProvider, PlaceSearchError } from '../services/placeSearch';
import { useMapStore } from '../store/useMapStore';
import { LocationSuggestion } from '../types/placeSearch';

export const SUGGESTION_DEBOUNCE_MS = 300;
export const SUGGESTION_MIN_QUERY_LENGTH = 3;
const SUGGESTION_ERROR_MESSAGE = 'Recherche indisponible. Réessaie dans un instant.';

export interface UseLocationSuggestionsResult {
  suggestions: LocationSuggestion[];
  isSearching: boolean;
  /** French message when the search service could not answer, `null` otherwise. */
  error: string | null;
  /** The suggestions answer the text as it is now (the search for it is over). */
  isSettled: boolean;
}

const NO_SUGGESTIONS: LocationSuggestion[] = [];

/**
 * Places and addresses matching what the user types in a « where? » field, from the search
 * provider (OpenStreetMap, never Google). Typing is debounced (300 ms, 3 characters min) and
 * stale answers are ignored. Results close to the user (else to the map centre) come first;
 * only that position, rounded, is sent to the provider.
 *
 * @param query - text typed by the user; an empty `query` (or `enabled = false`) searches nothing
 * @param enabled - `false` while the field has a choice already, to stop searching
 * @returns the suggestions and the state of the search
 */
export function useLocationSuggestions(
  query: string,
  enabled: boolean = true,
): UseLocationSuggestionsResult {
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>(NO_SUGGESTIONS);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settledQuery, setSettledQuery] = useState<string | null>(null);
  const trimmed = query.trim();
  const isActive = enabled && trimmed.length >= SUGGESTION_MIN_QUERY_LENGTH;

  useEffect(() => {
    if (!isActive) {
      setSuggestions(NO_SUGGESTIONS);
      setIsSearching(false);
      setError(null);
      setSettledQuery(null);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const { userLocation, centerRegion } = useMapStore.getState();
      const bias = userLocation ?? centerRegion;
      setIsSearching(true);
      setError(null);
      try {
        const found = await getPlaceSearchProvider().suggest(
          trimmed,
          { latitude: bias.latitude, longitude: bias.longitude },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setSuggestions(found);
        setSettledQuery(trimmed);
      } catch (searchError: unknown) {
        if (controller.signal.aborted) return;
        setSuggestions(NO_SUGGESTIONS);
        setError(
          searchError instanceof PlaceSearchError
            ? searchError.userMessage
            : SUGGESTION_ERROR_MESSAGE,
        );
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, SUGGESTION_DEBOUNCE_MS);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [isActive, trimmed]);

  return { suggestions, isSearching, error, isSettled: isActive && settledQuery === trimmed };
}
