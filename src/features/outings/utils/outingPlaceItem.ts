import { PlaceCategoryFilter, PlaceItem } from '@/features/carte/types/carte';
import { LocatedPlace } from './threadUtils';
import { normalizeText } from './wishUtils';

const MAP_CATEGORIES: ReadonlyArray<PlaceCategoryFilter> = [
  'resto',
  'bar',
  'activite',
  'nature',
  'culture',
];

/** A place of the outing, as the map draws it. */
export const toPlaceItem = (place: LocatedPlace): PlaceItem => ({
  id: place.id,
  title: place.name ?? 'Lieu',
  category: MAP_CATEGORIES.find((category) => category === place.category) ?? 'activite',
  latitude: place.latitude,
  longitude: place.longitude,
  address: place.address ?? '',
  rating: 0,
  reviewsCount: 0,
  isPrivate: !place.isPublic,
});

const THEME_CATEGORIES: Record<string, PlaceCategoryFilter> = {
  resto: 'resto',
  bar: 'bar',
  cafe: 'bar',
  balade: 'nature',
  'pique-nique': 'nature',
  sport: 'activite',
  jeux: 'activite',
  cine: 'culture',
  concert: 'culture',
  expo: 'culture',
};

/** Places to show first on the map for a theme: « Resto » → the restaurants. */
export const categoryOfTheme = (theme: string): PlaceCategoryFilter =>
  THEME_CATEGORIES[normalizeText(theme)] ?? 'all';
