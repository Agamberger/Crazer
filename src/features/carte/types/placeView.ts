/** Where the opening hours of a sheet come from. */
export type HoursSource = 'google' | 'osm';

/** Photo shown on a sheet, with the author to credit. */
export interface PlaceViewPhoto {
  url: string;
  credit?: string;
}

/**
 * What the unified place sheet shows: the Crazer / OSM place completed by live Google data.
 * Display only — it is never stored (Google content may not be) and never used to identify
 * the place.
 */
export interface PlaceView {
  address: string;
  phone?: string;
  website?: string;
  priceRange?: string;
  rating: number;
  reviewsCount: number;
  openingHours?: string[];
  openingHoursSource?: HoursSource;
  isOpenNow?: boolean;
  photos: PlaceViewPhoto[];
  googleMapsUri?: string;
  /** Whether live Google data is part of this view (its credit must then be shown). */
  hasGoogleData: boolean;
}
