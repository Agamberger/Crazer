import { PlaceItem } from './carte';

/** A result of the map search: a place to open, or an area (town, street…) to move to. */
export type PlaceSearchHit =
  | { kind: 'place'; place: PlaceItem }
  | {
      kind: 'area';
      key: string;
      name: string;
      subtitle?: string;
      latitude: number;
      longitude: number;
    };

/** Where the search is centred: results close to it come first. */
export interface SearchBias {
  latitude: number;
  longitude: number;
}

/**
 * A place or an address a user can pick when a form asks « where? » (an activity of an outing…):
 * the `place` is ready to be saved with `ensurePlaceExists`.
 */
export interface LocationSuggestion {
  /** Stable key of the OSM element, to key a list. */
  key: string;
  place: PlaceItem;
}
