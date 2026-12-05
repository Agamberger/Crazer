import { act, renderHook } from '@testing-library/react-native';
import { usePlaceSheet } from '../hooks/usePlaceSheet';
import { PlaceItem } from '../types/carte';

const place = (id: string, googlePlaceId?: string): PlaceItem => ({
  id,
  googlePlaceId,
  title: id,
  category: 'bar',
  latitude: 48.86,
  longitude: 2.34,
  address: '',
  rating: 0,
  reviewsCount: 0,
});

describe('usePlaceSheet', () => {
  it('starts closed: a selected place shows its peek card first', () => {
    const { result } = renderHook(() => usePlaceSheet(place('osm-1')));
    expect(result.current.isOpen).toBe(false);
  });

  it('opens and closes for every kind of place', () => {
    const { result, rerender } = renderHook(
      ({ selected }: { selected: PlaceItem | null }) => usePlaceSheet(selected),
      { initialProps: { selected: place('google-ChIJ1', 'ChIJ1') as PlaceItem | null } },
    );

    act(() => result.current.open());
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.close());
    expect(result.current.isOpen).toBe(false);

    rerender({ selected: place('uuid-1') });
    act(() => result.current.open());
    expect(result.current.isOpen).toBe(true);
  });

  it('closes when another place is selected or the selection is cleared', () => {
    const { result, rerender } = renderHook(
      ({ selected }: { selected: PlaceItem | null }) => usePlaceSheet(selected),
      { initialProps: { selected: place('uuid-1') as PlaceItem | null } },
    );
    act(() => result.current.open());

    rerender({ selected: place('uuid-2') });
    expect(result.current.isOpen).toBe(false);

    act(() => result.current.open());
    rerender({ selected: null });
    expect(result.current.isOpen).toBe(false);
    act(() => result.current.open());
    expect(result.current.isOpen).toBe(false);
  });

  it('stays open when the same place is refreshed with new details', () => {
    const { result, rerender } = renderHook(
      ({ selected }: { selected: PlaceItem | null }) => usePlaceSheet(selected),
      { initialProps: { selected: place('osm-tile/1') as PlaceItem | null } },
    );
    act(() => result.current.open());
    rerender({ selected: { ...place('osm-tile/1'), address: '1 rue X' } });
    expect(result.current.isOpen).toBe(true);
  });
});
