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
