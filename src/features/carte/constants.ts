import type { BadgeTone } from '@/shared/components/Badge';
import { BasemapStyleName, MapStyleMode } from './types/carte';

export interface PlaceCategoryLabel {
  name: string;
  /** Badge tone: the theme decides the actual colors. */
  badgeTone: BadgeTone;
}

/** Label and badge tone of each place category (place sheet, adding to an outing). */
export const PLACE_CATEGORY_LABELS: Record<string, PlaceCategoryLabel> = {
  resto: { name: 'Restaurant', badgeTone: 'secondary' },
  bar: { name: 'Bar & Lounge', badgeTone: 'info' },
  activite: { name: 'Activité', badgeTone: 'primary' },
  nature: { name: 'Outdoor', badgeTone: 'success' },
  culture: { name: 'Culture', badgeTone: 'warning' },
  all: { name: 'Lieu', badgeTone: 'primary' },
};

export const getPlaceCategoryLabel = (category: string): PlaceCategoryLabel =>
  PLACE_CATEGORY_LABELS[category] || PLACE_CATEGORY_LABELS.all;

/** Id prefix of the places read from the map tiles (`osm-tile/<tile feature id>`). */
export const TILE_PLACE_ID_PREFIX = 'osm-tile/';

/** Age after which stored OpenStreetMap details are fetched again from Overpass (30 days). */
export const OSM_DETAILS_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Base URL of the OpenFreeMap vector styles (free OSM tiles, no API key, provided as-is). */
export const OPENFREEMAP_STYLES_BASE_URL = 'https://tiles.openfreemap.org/styles';

/** MapLibre style URL of each OpenFreeMap style (native MapLibre and web vector map). */
export const MAP_STYLE_URLS: Record<BasemapStyleName, string> = {
  dark: `${OPENFREEMAP_STYLES_BASE_URL}/dark`,
  liberty: `${OPENFREEMAP_STYLES_BASE_URL}/liberty`,
  positron: `${OPENFREEMAP_STYLES_BASE_URL}/positron`,
};

/** OpenFreeMap style recolored by the `theme` map style: plain, with few colors to replace. */
export const THEMED_MAP_BASE_STYLE: BasemapStyleName = 'positron';

/** How long the download of a basemap style may take before it is given up (ms). */
export const MAP_STYLE_TIMEOUT_MS = 10_000;

/** Delay before trying again a basemap style download that failed (ms). */
export const MAP_STYLE_RETRY_MS = 15_000;

/** Map style the app opens with: the colors of the app theme. */
export const DEFAULT_MAP_STYLE_MODE: MapStyleMode = 'theme';

/** Attribution required by OpenFreeMap, OpenMapTiles and OpenStreetMap (HTML, web map). */
export const MAP_ATTRIBUTION_HTML =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">© OpenFreeMap</a> ' +
  '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
