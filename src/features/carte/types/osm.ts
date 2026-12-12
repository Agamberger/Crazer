/** Kind of an OpenStreetMap element. */
export type OsmElementType = 'node' | 'way' | 'relation';

/** One OpenStreetMap element, e.g. `{ type: 'node', id: 1856738753 }`. */
export interface OsmElementRef {
  type: OsmElementType;
  id: number;
}

/** Tags of an OpenStreetMap element (`key` → `value`). */
export type OsmTags = Readonly<Record<string, string>>;

/** Social network linked from an OSM place. */
export type OsmSocialNetwork = 'facebook' | 'instagram';

export interface OsmSocialLink {
  network: OsmSocialNetwork;
  /** Always an `https://` link. */
  url: string;
}

/** Fact about an OSM place shown as a chip on its sheet. */
export type OsmPlaceFeature =
  | 'outdoor_seating'
  | 'indoor_seating'
  | 'microbrewery'
  | 'organic'
  | 'organic_only'
  | 'wheelchair'
  | 'wheelchair_limited'
  | 'vegetarian'
  | 'vegetarian_only'
  | 'vegan'
  | 'vegan_only'
  | 'wifi'
  | 'wifi_free';

/** Details of a place found in OpenStreetMap, shown on its sheet. */
export interface OsmPlaceDetails {
  /** « 30 Avenue Jules Julien, Toulouse »; absent without a street. */
  address?: string;
  /** Raw OSM `opening_hours` value, e.g. « Mo-Sa 12:00-23:00 ». */
  openingHours?: string[];
  phone?: string;
  /** Always an `http(s)://` link. */
  website?: string;
  /** French name (`name:fr`), when it differs from the name. */
  frenchName?: string;
  socialLinks: OsmSocialLink[];
  /** OSM `cuisine` values, e.g. `['pizza', 'italian']`. */
  cuisines: string[];
  /** OSM `product` values, e.g. `['beer', 'sodas']`. */
  products: string[];
  features: OsmPlaceFeature[];
}
