import { useEffect, useMemo, useState } from 'react';
import { resolveGooglePlaceId } from '../services/googlePlaceMatcher';
import {
  getGooglePlaceDetails,
  GooglePlaceDetails,
  GooglePlacesErrorKind,
  toGooglePlacesErrorKind,
} from '../services/googlePlaces';
import { PlaceItem } from '../types/carte';
import { PlaceView } from '../types/placeView';
import { mergePlaceView } from '../utils/mergePlaceView';

/** State of the Google part of a sheet: Google is looked up when the sheet opens. */
export type GoogleLookupState =
  | { status: 'loading' }
  | { status: 'ready'; details: GooglePlaceDetails }
  | { status: 'none' }
  | { status: 'unavailable'; reason: GooglePlacesErrorKind };

const LOADING: GoogleLookupState = { status: 'loading' };

export interface MergedPlaceView {
  view: PlaceView;
  google: GoogleLookupState;
}

/**
 * The place completed with live Google data, for the unified place sheet. The Google place ID
 * of the place is resolved (already known, stored link, or one Google lookup that is then
 * stored), its details are loaded, and merged with the Crazer / OSM data (see `mergePlaceView`).
 * The OSM / Crazer data shows at once; Google data is added when it arrives.
 *
 * @param place - the Crazer / OSM place, with its OSM details
 * @returns the view to display and the state of the Google lookup
 */
export function useMergedPlaceView(place: PlaceItem): MergedPlaceView {
  const [lookup, setLookup] = useState<{ placeId: string; state: GoogleLookupState } | null>(null);
  const { id, googlePlaceId, title, latitude, longitude } = place;

  useEffect(() => {
    let isCurrent = true;
    const finish = (state: GoogleLookupState) => {
      if (isCurrent) setLookup({ placeId: id, state });
    };
    resolveGooglePlaceId({ id, googlePlaceId, title, latitude, longitude })
      .then(async (resolvedId) => {
        if (!resolvedId) return finish({ status: 'none' });
        return finish({ status: 'ready', details: await getGooglePlaceDetails(resolvedId) });
      })
      .catch((error: unknown) =>
        finish({ status: 'unavailable', reason: toGooglePlacesErrorKind(error) }),
      );
    return () => {
      isCurrent = false;
    };
  }, [id, googlePlaceId, title, latitude, longitude]);

  const google = lookup?.placeId === id ? lookup.state : LOADING;
  const details = google.status === 'ready' ? google.details : null;
  const view = useMemo(() => mergePlaceView(place, details), [place, details]);
  return { view, google };
}
