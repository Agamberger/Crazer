import { OsmPlaceFeature, OsmSocialNetwork } from '../types/osm';

export interface OsmLabel {
  label: string;
  emoji: string;
}

/** Chip of each OSM fact shown on a place sheet. */
export const OSM_FEATURE_LABELS: Readonly<Record<OsmPlaceFeature, OsmLabel>> = {
  outdoor_seating: { label: 'Terrasse', emoji: '☀️' },
  indoor_seating: { label: 'Salle intérieure', emoji: '🪑' },
  microbrewery: { label: 'Microbrasserie', emoji: '🍺' },
  organic: { label: 'Produits bio', emoji: '🌱' },
  organic_only: { label: '100 % bio', emoji: '🌱' },
  wheelchair: { label: 'Accessible en fauteuil', emoji: '♿' },
  wheelchair_limited: { label: 'Accès fauteuil partiel', emoji: '♿' },
  vegetarian: { label: 'Options végétariennes', emoji: '🥗' },
  vegetarian_only: { label: '100 % végétarien', emoji: '🥗' },
  vegan: { label: 'Options véganes', emoji: '🌿' },
  vegan_only: { label: '100 % végane', emoji: '🌿' },
  wifi: { label: 'Wi-Fi', emoji: '📶' },
  wifi_free: { label: 'Wi-Fi gratuit', emoji: '📶' },
};

/** Chip of each social network linked from a place. */
export const OSM_SOCIAL_LABELS: Readonly<Record<OsmSocialNetwork, OsmLabel>> = {
  facebook: { label: 'Facebook', emoji: '📘' },
  instagram: { label: 'Instagram', emoji: '📸' },
};

/** French name of the most common OSM `cuisine` and `product` values. */
const OSM_VALUE_LABELS: Readonly<Record<string, string>> = {
  african: 'africaine',
  american: 'américaine',
  asian: 'asiatique',
  bagel: 'bagels',
  barbecue: 'barbecue',
  beer: 'bière',
  breakfast: 'petit-déjeuner',
  brunch: 'brunch',
  burger: 'burgers',
  cake: 'pâtisseries',
  chinese: 'chinoise',
  cider: 'cidre',
  cocktails: 'cocktails',
  coffee_shop: 'café',
  coffee: 'café',
  crepe: 'crêpes',
  french: 'française',
  greek: 'grecque',
  ice_cream: 'glaces',
  indian: 'indienne',
  italian: 'italienne',
  japanese: 'japonaise',
  juice: 'jus',
  kebab: 'kebab',
  korean: 'coréenne',
  lebanese: 'libanaise',
  mediterranean: 'méditerranéenne',
  mexican: 'mexicaine',
  pizza: 'pizzas',
  regional: 'régionale',
  salad: 'salades',
  sandwich: 'sandwichs',
  seafood: 'fruits de mer',
  soda: 'sodas',
  sodas: 'sodas',
  spanish: 'espagnole',
  steak_house: 'grillades',
  sushi: 'sushis',
  tapas: 'tapas',
  tea: 'thé',
  thai: 'thaïlandaise',
  vegan: 'végane',
  vegetarian: 'végétarienne',
  vietnamese: 'vietnamienne',
  wine: 'vin',
};

/**
 * Readable French list of OSM `cuisine` / `product` values.
 *
 * @param values - OSM values, e.g. `['beer', 'sodas']`
 * @returns « bière, sodas »; an unknown value is shown as is, underscores as spaces
 */
export function formatOsmValues(values: readonly string[]): string {
  return values
    .map((value) => OSM_VALUE_LABELS[value.toLowerCase()] ?? value.replace(/_/g, ' '))
    .join(', ');
}
