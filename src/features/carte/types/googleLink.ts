/** Kind of place a Google place ID is linked to. */
export type GoogleLinkSource = 'osm' | 'crazer';

/** A place of Crazer's own data a Google place ID can be linked to. */
export interface PlaceLinkRef {
  source: GoogleLinkSource;
  /** OSM element (`node/1856738753`) for `osm`, place UUID for `crazer`. */
  ref: string;
}

/** Stored result of a Google lookup of a place (the place ID is the only Google value kept). */
export type GoogleLink =
  | { status: 'matched'; googlePlaceId: string; checkedAt: Date }
  | { status: 'no_match'; checkedAt: Date };
