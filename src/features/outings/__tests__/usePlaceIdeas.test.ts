import { act, renderHook } from '@testing-library/react-native';
import { searchPlaces } from '@/features/carte/services/placeService';
import { useMapStore } from '@/features/carte/store/useMapStore';
import { usePlaceIdeas } from '../hooks/usePlaceIdeas';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/carte/services/placeService', () => ({ searchPlaces: jest.fn() }));
const mockSearch = jest.fn();
jest.mock('@/features/carte/services/placeSearch', () => ({
  getPlaceSearchProvider: () => ({ search: mockSearch }),
}));

const REMOTE = {
  id: 'osm-1',
  title: 'Ramen Ya',
  category: 'resto',
  latitude: 48.85,
  longitude: 2.35,
  address: '1 rue X',
  rating: 0,
  reviewsCount: 0,
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  mockSearch.mockResolvedValue([
    { kind: 'area', area: { id: 'z', name: 'Paris', latitude: 48, longitude: 2, zoomLevel: 11 } },
    { kind: 'place', place: REMOTE },
  ]);
});
afterEach(() => jest.useRealTimers());

const search = async (text: string) => {
  const hook = renderHook(() => usePlaceIdeas(text));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(400);
  });
  return hook.result.current;
};

describe('usePlaceIdeas', () => {
  it('returns the places only, even when one source fails', async () => {
    jest.mocked(searchPlaces).mockRejectedValue(new Error('offline'));
    const result = await search('ramen');
    expect(result.places.map((place) => place.title)).toEqual(['Ramen Ya']);
    expect(result.isSearching).toBe(false);
  });

  it('searches nothing for a single letter', async () => {
    const result = await search(' r ');
    expect(mockSearch).not.toHaveBeenCalled();
    expect(result).toEqual({ places: [], isSearching: false });
  });

  it('sends a rounded position to the search service', async () => {
    jest.mocked(searchPlaces).mockResolvedValue([]);
    await search('ramen');
    const [, bias] = mockSearch.mock.calls[0];
    expect(bias.latitude).toBe(Math.round(bias.latitude * 100) / 100);
  });

  it('searches Crazer’s places everywhere while the map shows a whole country', async () => {
    jest.mocked(searchPlaces).mockResolvedValue([]);
    await search('ramen');
    expect(searchPlaces).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ radius_m: expect.anything() }),
    );

    useMapStore.getState().setCenterRegion({ latitude: 48.8566, longitude: 2.3522, zoomLevel: 14 });
    await search('ramen');
    expect(searchPlaces).toHaveBeenLastCalledWith(
      expect.objectContaining({ lat: 48.86, lng: 2.35, radius_m: 50_000 }),
    );
  });

  it('never sends the position of the user to the search service, only the map centre', async () => {
    jest.mocked(searchPlaces).mockResolvedValue([]);
    const store = useMapStore.getState();
    store.setCenterRegion({ latitude: 45.7612, longitude: 4.8412, zoomLevel: 14 });
    store.setUserLocation({ latitude: 48.8566, longitude: 2.3522 });
    await search('ramen');
    expect(mockSearch.mock.calls[0][1]).toEqual({ latitude: 45.76, longitude: 4.84 });
    // Crazer's own search is still around the user.
    expect(searchPlaces).toHaveBeenLastCalledWith(
      expect.objectContaining({ lat: 48.86, lng: 2.35 }),
    );
    store.setUserLocation(null);
  });

  it('searches around the map on screen when there is one', async () => {
    jest.mocked(searchPlaces).mockResolvedValue([]);
    useMapStore.getState().setUserLocation({ latitude: 48.8566, longitude: 2.3522 });
    renderHook(() => usePlaceIdeas('ramen', { latitude: 45.76, longitude: 4.84, zoomLevel: 14 }));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(400);
    });
    expect(mockSearch.mock.calls[0][1]).toEqual({ latitude: 45.76, longitude: 4.84 });
    expect(searchPlaces).toHaveBeenLastCalledWith(
      expect.objectContaining({ lat: 45.76, lng: 4.84 }),
    );
    useMapStore.getState().setUserLocation(null);
  });
});
