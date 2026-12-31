import { PlaceItem, SavedPlaceRef } from '../types/carte';
import { applyOsmDetails, osmLookupIdOf } from '../utils/osmPlaceItem';
import { getGooglePlaceDetails, googlePlaceToPlaceItem } from './googlePlaces';
import { fetchOsmPlaceDetails } from './osmPlacesService';
import { fetchPublicPlace } from './placeService';

/** A place whose sheet is opened: already read from the map or a search, or only saved. */
export type PlaceInfoTarget = PlaceItem | SavedPlaceRef;

const isPlaceItem = (target: PlaceInfoTarget): target is PlaceItem => 'title' in target;

/** What the sheet of a place needs, wherever it is opened from. */
export const placeInfoService = {
  /**
   * The place itself: what Crazer saved, or live Google data for a Google place.
   * @returns `null` when there is nothing to show (private address, deleted place).
   * @throws when it cannot be read.
   */
  load: async (target: PlaceInfoTarget): Promise<PlaceItem | null> => {
    if (isPlaceItem(target)) return target.isPrivate ? null : target;
    if (target.googlePlaceId) {
      const details = await getGooglePlaceDetails(target.googlePlaceId);
      return googlePlaceToPlaceItem(details, target.id);
    }
    return fetchPublicPlace(target);
  },

  /** The place with its OpenStreetMap details, or as it is when there are none. */
  complete: async (place: PlaceItem): Promise<PlaceItem> => {
    const lookupId = osmLookupIdOf(place);
    if (!lookupId || place.osmDetails) return place;
    try {
      const { title, latitude, longitude } = place;
      const details = await fetchOsmPlaceDetails(lookupId, title, latitude, longitude);
      return details ? applyOsmDetails(place, details) : place;
    } catch {
      return place;
    }
  },
};
