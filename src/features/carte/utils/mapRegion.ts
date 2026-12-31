import { MapRegion } from '../types/carte';

/** Same centre and same zoom. */
export const isSameRegion = (a: MapRegion | null, b: MapRegion | null): boolean =>
  a?.latitude === b?.latitude && a?.longitude === b?.longitude && a?.zoomLevel === b?.zoomLevel;
