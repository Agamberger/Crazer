import {
  NEARBY_MAX_RADIUS_DEGREES,
  NEARBY_MIN_RADIUS_DEGREES,
  nearbyBoundingBox,
  nearbyRadiusDegrees,
  roundSearchBias,
} from '../utils/searchBias';

describe('roundSearchBias', () => {
  it('rounds the map centre to 2 decimals', () => {
    expect(roundSearchBias({ latitude: 43.604652, longitude: 1.444209 })).toEqual({
      latitude: 43.6,
      longitude: 1.44,
    });
  });
});

describe('nearbyRadiusDegrees', () => {
  it('stays at the minimum on a zoomed-in map or when the zoom is unknown', () => {
    expect(nearbyRadiusDegrees(14)).toBe(NEARBY_MIN_RADIUS_DEGREES);
    expect(nearbyRadiusDegrees(undefined)).toBe(NEARBY_MIN_RADIUS_DEGREES);
    expect(nearbyRadiusDegrees(Number.NaN)).toBe(NEARBY_MIN_RADIUS_DEGREES);
  });

  it('grows as the map is zoomed out, up to the maximum', () => {
    expect(nearbyRadiusDegrees(10)).toBeGreaterThan(NEARBY_MIN_RADIUS_DEGREES);
    expect(nearbyRadiusDegrees(9)).toBeGreaterThan(nearbyRadiusDegrees(10));
    expect(nearbyRadiusDegrees(6)).toBe(NEARBY_MAX_RADIUS_DEGREES);
    expect(nearbyRadiusDegrees(1)).toBe(NEARBY_MAX_RADIUS_DEGREES);
  });
});

describe('nearbyBoundingBox', () => {
  it('is a west,south,east,north box around the centre, wider in longitude than in latitude', () => {
    const box = nearbyBoundingBox({ latitude: 45, longitude: 5 }, 0.3);
    const [west, south, east, north] = (box as string).split(',').map(Number);
    expect(south).toBeCloseTo(44.7, 4);
    expect(north).toBeCloseTo(45.3, 4);
    expect(west).toBeLessThan(4.7);
    expect(east).toBeGreaterThan(5.3);
    expect((east - west) / 2).toBeCloseTo(0.3 / Math.cos((45 * Math.PI) / 180), 3);
  });

  it('gives no box when it would cross the date line or reach a pole', () => {
    expect(nearbyBoundingBox({ latitude: 0, longitude: 179.9 }, 0.3)).toBeNull();
    expect(nearbyBoundingBox({ latitude: 0, longitude: -179.9 }, 0.3)).toBeNull();
    expect(nearbyBoundingBox({ latitude: 89.9, longitude: 0 }, 0.3)).toBeNull();
    expect(nearbyBoundingBox({ latitude: -89.9, longitude: 0 }, 0.3)).toBeNull();
  });
});
