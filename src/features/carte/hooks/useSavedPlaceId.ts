import { useEffect, useState } from 'react';
import { placeContributionsService } from '@/features/place-contributions';
import { PlaceSource } from '@/shared/types/place';
import { PlaceItem } from '../types/carte';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OSM_ID_PREFIX = 'osm-';

/** Provider and provider id under which an external map item is saved in `places`. */
interface ExternalSource {
  source: PlaceSource;
  sourceId: string;
}

const externalSourceOf = (place: PlaceItem): ExternalSource | null => {
  if (place.googlePlaceId) return { source: 'google', sourceId: place.googlePlaceId };
  if (place.id.startsWith(OSM_ID_PREFIX)) {
    return { source: 'osm', sourceId: place.id.slice(OSM_ID_PREFIX.length) };
  }
  return null;
};

/**
 * `places` id of a map item: its own id for a saved Crazer place, the row saved by someone
 * for a Google or OpenStreetMap place, `null` when the place is not saved yet (it is saved on
 * the first contribution).
 *
 * @param place - item shown on the map or in a place card
 * @returns the `places` id, or `null`
 */
export function useSavedPlaceId(place: PlaceItem): string | null {
  // A saved Crazer place keeps its own row, even when it is linked to a Google place.
  const ownId = UUID_PATTERN.test(place.id) ? place.id : null;
  const external = ownId ? null : externalSourceOf(place);
  const source = external?.source ?? null;
  const sourceId = external?.sourceId ?? null;
  const [externalRowId, setExternalRowId] = useState<string | null>(null);

  useEffect(() => {
    setExternalRowId(null);
    if (!source || !sourceId) return undefined;
    let isCurrent = true;
    placeContributionsService
      .findPlaceIdBySource(source, sourceId)
      .then((id) => {
        if (isCurrent) setExternalRowId(id);
      })
      .catch(() => {
        // Unknown yet: the place is saved on the first contribution.
      });
    return () => {
      isCurrent = false;
    };
  }, [source, sourceId]);

  return ownId ?? externalRowId;
}
