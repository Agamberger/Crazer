import { MapVisibleArea } from './leafletMap';

/** Wait before loading the visible area: successive moves of the map must be over (ms). */
export const AREA_DEBOUNCE_MS = 400;
/** Most places loaded for a visible area. */
export const AREA_MAX_RESULTS = 100;
export const DEFAULT_RADIUS_M = 2000;
const MAX_AREA_RADIUS_M = 1_000_000;

/** Radius (m) to load for a visible area: at least the neighbourhood, at most about France. */
export const areaRadius = ({ radiusM }: MapVisibleArea): number =>
  Math.round(Math.min(MAX_AREA_RADIUS_M, Math.max(DEFAULT_RADIUS_M, radiusM)));
