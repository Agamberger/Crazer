import {
  OsmPlaceDetails,
  OsmPlaceFeature,
  OsmSocialLink,
  OsmSocialNetwork,
  OsmTags,
} from '../types/osm';

/**
 * OSM tag keys shown on a place sheet, the only ones stored in Crazer (same list as
 * `osm_place_detail_tag_keys()` in the database). Others (`ref:FR:SIRET`, `operator`,
 * `check_date`…) are of no use to the user and are dropped.
 */
export const USEFUL_OSM_TAG_KEYS = [
  'name',
  'name:fr',
  'addr:housenumber',
  'addr:street',
  'addr:postcode',
  'addr:city',
  'contact:housenumber',
  'contact:street',
  'contact:postcode',
  'contact:city',
  'opening_hours',
  'phone',
  'contact:phone',
  'contact:mobile',
  'website',
  'contact:website',
  'contact:facebook',
  'facebook',
  'contact:instagram',
  'instagram',
  'cuisine',
  'product',
  'outdoor_seating',
  'indoor_seating',
  'microbrewery',
  'organic',
  'wheelchair',
  'diet:vegetarian',
  'diet:vegan',
  'internet_access',
  'internet_access:fee',
] as const;

/** Longest OSM tag value (OSM limit), also enforced by the database. */
export const MAX_OSM_TAG_VALUE_LENGTH = 255;

const USEFUL_KEYS: ReadonlySet<string> = new Set(USEFUL_OSM_TAG_KEYS);

/**
 * Keeps the tags the app shows, with a non-blank value of at most 255 characters.
 *
 * @param tags - all the tags of an OSM element
 * @returns the useful tags, values trimmed
 */
export function pickUsefulTags(tags: OsmTags): Record<string, string> {
  const useful: Record<string, string> = {};
  for (const [key, rawValue] of Object.entries(tags)) {
    const value = rawValue.trim();
    if (USEFUL_KEYS.has(key) && value.length > 0 && value.length <= MAX_OSM_TAG_VALUE_LENGTH) {
      useful[key] = value;
    }
  }
  return useful;
}

const firstOf = (tags: OsmTags, keys: readonly string[]): string | undefined =>
  keys.map((key) => tags[key]?.trim()).find((value): value is string => Boolean(value));

const splitList = (value: string | undefined): string[] =>
  (value ?? '')
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean);

/**
 * Postal address from `addr:*`, or `contact:*` when `addr:*` gives no street.
 *
 * @param tags - OSM tags
 * @param deducedCity - municipality around the place, used when the tags give no city
 * @returns « 30 Avenue Jules Julien, 31000 Toulouse », or `undefined` without a street
 */
const formatAddress = (tags: OsmTags, deducedCity?: string): string | undefined => {
  const prefix = tags['addr:street'] ? 'addr' : 'contact';
  const street = tags[`${prefix}:street`];
  if (!street) return undefined;
  const line = [tags[`${prefix}:housenumber`], street].filter(Boolean).join(' ');
  const postcode = firstOf(tags, ['addr:postcode', 'contact:postcode']);
  const city = firstOf(tags, ['addr:city', 'contact:city']) ?? deducedCity?.trim();
  const locality = [postcode, city].filter(Boolean).join(' ');
  return [line, locality].filter(Boolean).join(', ');
};

/** `https://` link of a web value, `undefined` when it is not a web address. */
const toWebUrl = (value: string | undefined): string | undefined => {
  if (!value) return undefined;
  if (/^https?:\/\/[^\s]+$/i.test(value)) return value;
  if (/^www\.[^\s/]+\.[^\s]+$/i.test(value)) return `https://${value}`;
  return undefined;
};

const SOCIAL_PROFILE_BASE_URLS: Readonly<Record<OsmSocialNetwork, string>> = {
  facebook: 'https://www.facebook.com/',
  instagram: 'https://www.instagram.com/',
};

/** Link of a social profile given as a URL or as a bare account name (`@name`). */
const toSocialLink = (network: OsmSocialNetwork, value?: string): OsmSocialLink | null => {
  if (!value) return null;
  const url = toWebUrl(value);
  if (url) return { network, url };
  const account = value.replace(/^@/, '');
  if (!/^[\w.-]{1,100}$/.test(account)) return null;
  return { network, url: `${SOCIAL_PROFILE_BASE_URLS[network]}${account}` };
};

const isYes = (value?: string): boolean => value === 'yes';

/** Feature of a yes / only tag (`organic=only` → `organic_only`). */
const yesOrOnly = (
  value: string | undefined,
  yes: OsmPlaceFeature,
  only: OsmPlaceFeature,
): OsmPlaceFeature | null => {
  if (value === 'only') return only;
  return isYes(value) ? yes : null;
};

const WIFI_VALUES: ReadonlySet<string> = new Set(['wlan', 'yes', 'wifi']);

const featuresOf = (tags: OsmTags): OsmPlaceFeature[] => {
  const wifi = WIFI_VALUES.has(tags.internet_access ?? '')
    ? tags['internet_access:fee'] === 'no'
      ? 'wifi_free'
      : 'wifi'
    : null;
  const wheelchair =
    tags.wheelchair === 'limited'
      ? 'wheelchair_limited'
      : isYes(tags.wheelchair)
        ? 'wheelchair'
        : null;
  const features: (OsmPlaceFeature | null)[] = [
    isYes(tags.outdoor_seating) ? 'outdoor_seating' : null,
    isYes(tags.indoor_seating) ? 'indoor_seating' : null,
    isYes(tags.microbrewery) ? 'microbrewery' : null,
    yesOrOnly(tags.organic, 'organic', 'organic_only'),
    yesOrOnly(tags['diet:vegetarian'], 'vegetarian', 'vegetarian_only'),
    yesOrOnly(tags['diet:vegan'], 'vegan', 'vegan_only'),
    wheelchair,
    wifi,
  ];
  return features.filter((feature): feature is OsmPlaceFeature => feature !== null);
};

/**
 * Turns OSM tags into sheet details.
 *
 * @param tags - tags of the OSM element
 * @param deducedCity - municipality around the place (Overpass `is_in`), used when the tags
 *   give no city
 * @returns the details found (address, hours, contact, social links, cuisine, products, facts)
 */
export function tagsToDetails(tags: OsmTags, deducedCity?: string): OsmPlaceDetails {
  const frenchName = tags['name:fr']?.trim();
  const socialLinks = [
    toSocialLink('facebook', firstOf(tags, ['contact:facebook', 'facebook'])),
    toSocialLink('instagram', firstOf(tags, ['contact:instagram', 'instagram'])),
  ].filter((link): link is OsmSocialLink => link !== null);
  return {
    address: formatAddress(tags, deducedCity),
    openingHours: tags.opening_hours ? [tags.opening_hours] : undefined,
    phone: firstOf(tags, ['phone', 'contact:phone', 'contact:mobile']),
    website: toWebUrl(firstOf(tags, ['website', 'contact:website'])),
    frenchName: frenchName && frenchName !== tags.name?.trim() ? frenchName : undefined,
    socialLinks,
    cuisines: splitList(tags.cuisine),
    products: splitList(tags.product),
    features: featuresOf(tags),
  };
}
