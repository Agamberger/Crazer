import { renderHook } from '@testing-library/react-native';
import { useRegionVersion } from '../hooks/useRegionVersion';
import { MapRegion } from '../types/carte';

const LYON: MapRegion = { latitude: 45.76, longitude: 4.84, zoomLevel: 13 };

describe('useRegionVersion', () => {
  it('changes with the region, not with each render', () => {
    const { result, rerender } = renderHook(
      ({ region }: { region: MapRegion | null }) => useRegionVersion(region),
      { initialProps: { region: LYON } },
    );
    const first = result.current;
    rerender({ region: { ...LYON } });
    expect(result.current).toBe(first);
    // Too close for a version made from rounded coordinates.
    rerender({ region: { ...LYON, latitude: 45.760001 } });
    expect(result.current).not.toBe(first);
  });
});
