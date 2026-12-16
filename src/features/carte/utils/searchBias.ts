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
