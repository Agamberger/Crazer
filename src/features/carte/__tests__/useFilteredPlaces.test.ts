import { act, renderHook } from '@testing-library/react-native';
import { useFilteredPlaces } from '../hooks/useFilteredPlaces';
import { useMapStore } from '../store/useMapStore';
import { PlaceItem } from '../types/carte';

const place = (id: string, category: PlaceItem['category']): PlaceItem => ({
  id,
  title: id,
  category,
  latitude: 48.86,
  longitude: 2.34,
  address: '',
  rating: 0,
  reviewsCount: 0,
});

describe('useFilteredPlaces', () => {
  beforeEach(() => {
    useMapStore.getState().resetFilters();
    useMapStore.setState({
      places: [place('osm-tile/1', 'resto'), place('osm-tile/2', 'culture')],
      selectedPlaceId: null,
    });
  });

  it('updates the map places as soon as the category filter changes', () => {
    const { result } = renderHook(() => useFilteredPlaces());
    expect(result.current.map((item) => item.id)).toEqual(['osm-tile/1', 'osm-tile/2']);

    act(() => useMapStore.getState().setSelectedCategory('culture'));

    expect(result.current.map((item) => item.id)).toEqual(['osm-tile/2']);
  });
});
