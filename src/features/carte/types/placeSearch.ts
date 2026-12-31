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

/** A street address, with its position. */
export interface AddressHit {
  /** « 10 Rue de Rivoli, 75004 Paris ». */
  address: string;
  latitude: number;
  longitude: number;
}

/**
 * Where the search is centred: results close to it come first. `zoomLevel` is the zoom of the
 * map; the more it is zoomed out, the wider the area searched first.
 */
export interface SearchBias {
  latitude: number;
  longitude: number;
  zoomLevel?: number;
}
