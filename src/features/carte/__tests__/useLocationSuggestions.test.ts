import { act, renderHook, waitFor } from '@testing-library/react-native';
import { SUGGESTION_DEBOUNCE_MS, useLocationSuggestions } from '../hooks/useLocationSuggestions';
import { getPlaceSearchProvider, PlaceSearchError } from '../services/placeSearch';
import { INITIAL_REGION, useMapStore } from '../store/useMapStore';
import { LocationSuggestion } from '../types/placeSearch';

jest.mock('../services/placeSearch', () => ({
  ...jest.requireActual('../services/placeSearch'),
  getPlaceSearchProvider: jest.fn(),
}));

const mockProvider = getPlaceSearchProvider as jest.Mock;
const suggest = jest.fn();

const SUGGESTION: LocationSuggestion = {
  key: 'node/42',
  place: {
    id: 'address-node/42',
    title: '12 Rue de la Paix',
    category: 'all',
    latitude: 48.8688,
    longitude: 2.3318,
    address: '12 Rue de la Paix, 75002 Paris',
    rating: 0,
    reviewsCount: 0,
  },
};

const flushDebounce = () => act(() => jest.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS + 10));

describe('useLocationSuggestions', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockProvider.mockReturnValue({ id: 'test', search: jest.fn(), suggest });
    suggest.mockResolvedValue([SUGGESTION]);
    useMapStore.setState({ userLocation: null, centerRegion: INITIAL_REGION });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('searches nothing under 3 characters, or when disabled', async () => {
    const { result, rerender } = renderHook(
      ({ query, enabled }: { query: string; enabled: boolean }) =>
        useLocationSuggestions(query, enabled),
      { initialProps: { query: 'ab', enabled: true } },
    );
    await flushDebounce();
    expect(suggest).not.toHaveBeenCalled();
    expect(result.current).toEqual({
      suggestions: [],
      isSearching: false,
      error: null,
      isSettled: false,
    });

    rerender({ query: '12 rue', enabled: false });
    await flushDebounce();
    expect(suggest).not.toHaveBeenCalled();
  });

  it('debounces typing and answers the suggestions of the last text', async () => {
    const { result, rerender } = renderHook(
      ({ query }: { query: string }) => useLocationSuggestions(query),
      { initialProps: { query: '12 r' } },
    );
    await act(() => jest.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS - 100));
    rerender({ query: '12 rue de la paix' });
    await flushDebounce();

    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest.mock.calls[0][0]).toBe('12 rue de la paix');
    expect(result.current.suggestions).toEqual([SUGGESTION]);
    expect(result.current.isSettled).toBe(true);
    expect(result.current.isSearching).toBe(false);
  });

  it('biases the search on the user position, else on the map centre', async () => {
    renderHook(() => useLocationSuggestions('12 rue de la paix'));
    await flushDebounce();
    expect(suggest.mock.calls[0][1]).toEqual({
      latitude: INITIAL_REGION.latitude,
      longitude: INITIAL_REGION.longitude,
    });

    useMapStore.setState({ userLocation: { latitude: 43.6, longitude: 1.44 } });
    renderHook(() => useLocationSuggestions('autre adresse'));
    await flushDebounce();
    expect(suggest.mock.calls[1][1]).toEqual({ latitude: 43.6, longitude: 1.44 });
  });

  it('reports a French message when the provider fails', async () => {
    suggest.mockRejectedValue(new PlaceSearchError('HTTP 503'));
    const { result } = renderHook(() => useLocationSuggestions('12 rue de la paix'));
    await flushDebounce();

    await waitFor(() =>
      expect(result.current.error).toBe('Recherche indisponible. Réessaie dans un instant.'),
    );
    expect(result.current.suggestions).toEqual([]);
    expect(result.current.isSettled).toBe(false);
  });

  it('ignores the answer of a text that changed meanwhile', async () => {
    let resolveFirst: (value: LocationSuggestion[]) => void = () => undefined;
    suggest.mockImplementationOnce(
      () =>
        new Promise<LocationSuggestion[]>((resolve) => {
          resolveFirst = resolve;
        }),
    );
    const { result, rerender } = renderHook(
      ({ query }: { query: string }) => useLocationSuggestions(query),
      { initialProps: { query: 'premier texte' } },
    );
    await flushDebounce();
    rerender({ query: 'second texte' });
    await act(async () => resolveFirst([SUGGESTION]));
    expect(result.current.suggestions).toEqual([]);

    await flushDebounce();
    expect(suggest).toHaveBeenCalledTimes(2);
    expect(result.current.suggestions).toEqual([SUGGESTION]);
  });
});
