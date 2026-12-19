import { SearchBias } from '../types/placeSearch';

/** Decimals kept of the map centre sent to a search service (0.01° ≈ 1.1 km). */
export const SEARCH_BIAS_DECIMALS = 2;

const SCALE = 10 ** SEARCH_BIAS_DECIMALS;

const roundCoordinate = (value: number): number => Math.round(value * SCALE) / SCALE;

/**
 * Coarse position sent to a third-party search service, so that it only learns the area the
 * user is looking at, not the exact centre of the map.
 *
 * @param bias - exact centre of the map
 * @returns the same position rounded to 2 decimals (about 1 km)
 */
export const roundSearchBias = (bias: SearchBias): SearchBias => ({
  latitude: roundCoordinate(bias.latitude),
  longitude: roundCoordinate(bias.longitude),
});

export const NEARBY_MIN_RADIUS_DEGREES = 0.3;
export const NEARBY_MAX_RADIUS_DEGREES = 2;
const NEARBY_VIEWPORT_WIDTHS = 2;
const MIN_COS_LATITUDE = 0.05;
const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

/**
 * Half-side of the area searched first around the map centre: two widths of what the map
 * shows, between 0.3° (about 33 km) and 2° (about 220 km), so a zoomed-out map searches wider.
 *
 * @param zoomLevel - zoom of the map; when missing or not a number, the minimum is used
 * @returns the radius in degrees of latitude
 */
export const nearbyRadiusDegrees = (zoomLevel?: number): number => {
  if (zoomLevel === undefined || !Number.isFinite(zoomLevel)) return NEARBY_MIN_RADIUS_DEGREES;
  const viewportWidthDegrees = 360 / 2 ** zoomLevel;
  return Math.min(
    NEARBY_MAX_RADIUS_DEGREES,
    Math.max(NEARBY_MIN_RADIUS_DEGREES, viewportWidthDegrees * NEARBY_VIEWPORT_WIDTHS),
  );
};

/**
 * Box of `radiusDegrees` of latitude around a position, wider in longitude so that it stays
 * about square on the ground.
 *
 * @param center - centre of the box
 * @param radiusDegrees - half-side of the box in degrees of latitude
 * @returns `west,south,east,north` as expected by the search service, or `null` when the box
 * would cross the date line or reach a pole (a box cannot be expressed there)
 */
export const nearbyBoundingBox = (center: SearchBias, radiusDegrees: number): string | null => {
  const longitudeRadius =
    radiusDegrees / Math.max(Math.cos((center.latitude * Math.PI) / 180), MIN_COS_LATITUDE);
  const isOutOfRange =
    Math.abs(center.latitude) + radiusDegrees > MAX_LATITUDE ||
    Math.abs(center.longitude) + longitudeRadius > MAX_LONGITUDE;
  if (isOutOfRange) return null;
  return [
    center.longitude - longitudeRadius,
    center.latitude - radiusDegrees,
    center.longitude + longitudeRadius,
    center.latitude + radiusDegrees,
  ]
    .map((value) => value.toFixed(4))
    .join(',');
};
