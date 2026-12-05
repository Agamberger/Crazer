import { renderHook, waitFor } from '@testing-library/react-native';
import { placeContributionsService } from '@/features/place-contributions';
import { useSavedPlaceId } from '../hooks/useSavedPlaceId';
import { PlaceItem } from '../types/carte';

jest.mock('@/features/place-contributions', () => ({
  placeContributionsService: { findPlaceIdBySource: jest.fn() },
}));

const findPlaceIdBySource = placeContributionsService.findPlaceIdBySource as jest.Mock;

const basePlace: PlaceItem = {
  id: 'osm-tile/42',
  title: 'Chez Paul',
  category: 'resto',
  latitude: 43.58,
  longitude: 1.45,
  address: 'x',
  rating: 0,
  reviewsCount: 0,
};

describe('useSavedPlaceId', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the own id of a saved Crazer place without any request', () => {
    const id = '3b241101-e2bb-4255-8caf-4136c566a962';
    const { result } = renderHook(() => useSavedPlaceId({ ...basePlace, id }));
    expect(result.current).toBe(id);
    expect(findPlaceIdBySource).not.toHaveBeenCalled();
  });

  it('finds the row saved for a Google place', async () => {
    findPlaceIdBySource.mockResolvedValue('row-google');
    const { result } = renderHook(() =>
      useSavedPlaceId({ ...basePlace, id: 'google-ChIJ1', googlePlaceId: 'ChIJ1' }),
    );
    await waitFor(() => expect(result.current).toBe('row-google'));
    expect(findPlaceIdBySource).toHaveBeenCalledWith('google', 'ChIJ1');
  });

  it('finds the row saved for an OpenStreetMap tile place', async () => {
    findPlaceIdBySource.mockResolvedValue('row-osm');
    const { result } = renderHook(() => useSavedPlaceId(basePlace));
    await waitFor(() => expect(result.current).toBe('row-osm'));
    expect(findPlaceIdBySource).toHaveBeenCalledWith('osm', 'tile/42');
  });

  it('returns null for an unsaved custom place', () => {
    const { result } = renderHook(() => useSavedPlaceId({ ...basePlace, id: 'custom-1' }));
    expect(result.current).toBeNull();
    expect(findPlaceIdBySource).not.toHaveBeenCalled();
  });
});
