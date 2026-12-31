import { useRef } from 'react';
import { MapRegion } from '../types/carte';
import { isSameRegion } from '../utils/mapRegion';

/**
 * Version of a `MapCamera` that follows a region: it changes each time the region does.
 * @param region region computed from what the map shows, `null` while there is nothing to show.
 */
export const useRegionVersion = (region: MapRegion | null): number => {
  const followed = useRef({ region, version: 0 });
  if (!isSameRegion(followed.current.region, region)) {
    followed.current = { region, version: followed.current.version + 1 };
  }
  return followed.current.version;
};
