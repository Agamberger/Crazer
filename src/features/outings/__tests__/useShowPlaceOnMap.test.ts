import { act, renderHook } from '@testing-library/react-native';
import { getGooglePlaceSummary } from '@/features/carte/services/googlePlaces';
import { INITIAL_REGION, useMapStore } from '@/features/carte/store/useMapStore';
import { PlaceItem } from '@/features/carte/types/carte';
import { useToastStore } from '@/shared/store/useToastStore';
import { toMapPlaceItem, useShowPlaceOnMap } from '../hooks/useShowPlaceOnMap';
import { ActivityPlace } from '../types/activities';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: mockNavigate }) }));
jest.mock('@/features/carte/services/googlePlaces', () => ({
  ...jest.requireActual('@/features/carte/services/googlePlaces'),
  getGooglePlaceSummary: jest.fn(),
}));
jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

const mockSummary = getGooglePlaceSummary as jest.Mock;

const SAVED: ActivityPlace = {
  id: 'p1',
  name: 'Strike',
  address: '1 rue X',
  googlePlaceId: null,
  latitude: 48.85,
  longitude: 2.35,
};
const GOOGLE: ActivityPlace = {
  id: 'p2',
  name: null,
  address: null,
  googlePlaceId: 'ChIJ1',
  latitude: null,
  longitude: null,
};
const OTHER: PlaceItem = {
  id: 'other',
  title: 'Autre',
  category: 'bar',
  latitude: 1,
  longitude: 1,
  address: 'x',
  rating: 0,
  reviewsCount: 0,
};

beforeEach(() => {
  jest.clearAllMocks();
  useToastStore.getState().clear();
  useMapStore.setState({
    places: [OTHER],
    selectedPlaceId: null,
    selectedCategory: 'bar',
    targetOutingId: 'o1',
    centerRegion: INITIAL_REGION,
  });
});

describe('toMapPlaceItem', () => {
  it('builds the map item of a saved place from its position', async () => {
    await expect(toMapPlaceItem(SAVED)).resolves.toEqual({
      id: 'p1',
      title: 'Strike',
      category: 'activite',
      latitude: 48.85,
      longitude: 2.35,
      address: '1 rue X',
      rating: 0,
      reviewsCount: 0,
    });
  });

  it('uses the placeholder address and name of a place that has none', async () => {
    await expect(toMapPlaceItem({ ...SAVED, name: null, address: null })).resolves.toMatchObject({
      title: 'Lieu',
      address: 'Adresse non renseignée',
    });
  });

  it('has no item for a place without position', async () => {
    await expect(toMapPlaceItem({ ...SAVED, latitude: null, longitude: null })).resolves.toBeNull();
  });

  it('fetches the position of a Google place live, keeping the saved id', async () => {
    mockSummary.mockResolvedValue({
      tier: 'summary',
      placeId: 'ChIJ1',
      name: 'Chez Google',
      address: '3 rue G',
      latitude: 45.1,
      longitude: 5.7,
      types: ['restaurant'],
    });
    await expect(toMapPlaceItem(GOOGLE)).resolves.toMatchObject({
      id: 'p2',
      googlePlaceId: 'ChIJ1',
      title: 'Chez Google',
      latitude: 45.1,
      longitude: 5.7,
    });

    mockSummary.mockResolvedValue({
      tier: 'summary',
      placeId: 'ChIJ1',
      name: 'Chez Google',
      latitude: null,
      longitude: null,
      types: [],
    });
    await expect(toMapPlaceItem(GOOGLE)).resolves.toBeNull();
  });
});

describe('useShowPlaceOnMap', () => {
  it('selects the place, centres the map on it and opens the map tab', async () => {
    const { result } = renderHook(() => useShowPlaceOnMap());
    let shown = false;
    await act(async () => {
      shown = await result.current(SAVED);
    });

    expect(shown).toBe(true);
    const map = useMapStore.getState();
    expect(map.selectedPlaceId).toBe('p1');
    expect(map.places.map((place) => place.id)).toEqual(['other', 'p1']);
    expect(map.selectedCategory).toBe('all');
    expect(map.targetOutingId).toBeNull();
    expect(map.centerRegion).toMatchObject({ latitude: 48.85, longitude: 2.35, zoomLevel: 17 });
    expect(mockNavigate).toHaveBeenCalledWith('/(tabs)/carte');
  });

  it('does not duplicate a place already on the map', async () => {
    useMapStore.setState({ places: [OTHER, { ...OTHER, id: 'p1' }] });
    const { result } = renderHook(() => useShowPlaceOnMap());
    await act(async () => {
      await result.current(SAVED);
    });
    expect(useMapStore.getState().places.filter((place) => place.id === 'p1')).toHaveLength(1);
  });

  it('reports a place without position and stays where it is', async () => {
    const { result } = renderHook(() => useShowPlaceOnMap());
    let shown = true;
    await act(async () => {
      shown = await result.current({ ...SAVED, latitude: null, longitude: null });
    });

    expect(shown).toBe(false);
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(useMapStore.getState().selectedPlaceId).toBeNull();
    expect(useToastStore.getState().queue).toHaveLength(1);
  });

  it('reports a Google place that cannot be fetched', async () => {
    mockSummary.mockRejectedValue(new Error('quota'));
    const { result } = renderHook(() => useShowPlaceOnMap());
    await act(async () => {
      await result.current(GOOGLE);
    });
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(useToastStore.getState().queue).toHaveLength(1);
  });
});
