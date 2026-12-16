import { GooglePlaceDetails, googlePlaceToPlaceItem } from '../services/googlePlaces';
import { PlaceItem, UNKNOWN_PLACE_ADDRESS } from '../types/carte';
import { PlaceView, PlaceViewPhoto } from '../types/placeView';

const knownAddress = (address: string | undefined): string | undefined =>
  address && address !== UNKNOWN_PLACE_ADDRESS ? address : undefined;

const photosOf = (place: PlaceItem): PlaceViewPhoto[] =>
  (place.images ?? []).map((url, index) => ({ url, credit: place.imageCredits?.[index] }));

const isOsmPlace = (place: PlaceItem): boolean => place.osmDetails !== undefined;

/**
 * Merges what the sheet shows about a place. Google is the most up to date for the address,
 * contact, hours and photos, and gives the rating when the place has none of its own (Crazer's
 * community rating is kept); OpenStreetMap and Crazer's own data fill what Google lacks
 * (and stand alone when Google does not know the place). Crazer community hours and photos
 * are added by their own sections, in front of these.
 *
 * @param place - the Crazer / OSM place (already completed with its OSM details)
 * @param google - live Google details of the same place, or `null`
 * @returns the view to display
 */
export function mergePlaceView(place: PlaceItem, google: GooglePlaceDetails | null): PlaceView {
  const own: PlaceView = {
    address: knownAddress(place.address) ?? UNKNOWN_PLACE_ADDRESS,
    phone: place.phone,
    website: place.website,
    priceRange: place.priceRange,
    rating: place.rating,
    reviewsCount: place.reviewsCount,
    openingHours: place.openingHours,
    openingHoursSource: place.openingHours?.length && isOsmPlace(place) ? 'osm' : undefined,
    isOpenNow: place.isOpenNow,
    photos: photosOf(place),
    hasGoogleData: false,
  };
  if (!google) return own;

  const live = googlePlaceToPlaceItem(google, place.id);
  const hasGoogleHours = Boolean(live.openingHours?.length);
  return {
    address: knownAddress(google.address) ?? own.address,
    phone: live.phone ?? own.phone,
    website: live.website ?? own.website,
    priceRange: live.priceRange ?? own.priceRange,
    rating: own.rating > 0 ? own.rating : live.rating,
    reviewsCount: own.rating > 0 ? own.reviewsCount : live.reviewsCount,
    openingHours: hasGoogleHours ? live.openingHours : own.openingHours,
    openingHoursSource: hasGoogleHours ? 'google' : own.openingHoursSource,
    isOpenNow: hasGoogleHours ? live.isOpenNow : own.isOpenNow,
    photos: [...photosOf(live), ...own.photos],
    googleMapsUri: live.googleMapsUri,
    hasGoogleData: true,
  };
}
