import { mix, Palette, withAlpha } from '@/shared/theme';

/** One layer of a MapLibre style document: only the fields the theming reads are typed. */
export interface MapStyleLayer {
  id: string;
  type: string;
  paint?: Record<string, unknown>;
  [key: string]: unknown;
}

/** A MapLibre style document (version 8), as served by OpenFreeMap. */
export interface MapStyleDocument {
  version: 8;
  layers: MapStyleLayer[];
  [key: string]: unknown;
}

/** What a map is drawn from: a style URL, or a style document built by the app. */
export type MapStyleSource = string | MapStyleDocument;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isMapStyleLayer = (value: unknown): value is MapStyleLayer =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.type === 'string' &&
  (value.paint === undefined || isRecord(value.paint));

/**
 * Narrows a downloaded value to a MapLibre style document.
 * @param value parsed JSON of a style URL.
 * @returns true when it is a version 8 style whose layers all have an id and a type.
 */
export const isMapStyleDocument = (value: unknown): value is MapStyleDocument =>
  isRecord(value) &&
  value.version === 8 &&
  Array.isArray(value.layers) &&
  value.layers.every(isMapStyleLayer);

/** Natural tints blended into the theme background: water and parks read as such in every theme. */
export const MAP_NATURE_TINTS = {
  water: '#3D8BFD',
  park: '#3FAE5A',
} as const;

/** Basemap colors derived from an app palette. */
export interface MapThemeColors {
  land: string;
  residential: string;
  park: string;
  water: string;
  ice: string;
  building: string;
  buildingOutline: string;
  road: string;
  roadMajor: string;
  roadCasing: string;
  railway: string;
  boundary: string;
  label: string;
  labelMuted: string;
  waterLabel: string;
  labelHalo: string;
}

/**
 * Basemap colors of a palette: the land is the app background, water and parks are blue and
 * green tints blended into it, roads and buildings use the surfaces, labels the text colors.
 * @param palette raw colors of the active theme.
 * @returns the colors of every basemap role.
 */
export const mapThemeColors = (palette: Palette): MapThemeColors => {
  const isDark = palette.scheme === 'dark';
  return {
    land: palette.background,
    residential: mix(palette.background, palette.surfaceAlt, 0.35),
    park: mix(palette.background, MAP_NATURE_TINTS.park, isDark ? 0.18 : 0.2),
    water: mix(palette.background, MAP_NATURE_TINTS.water, isDark ? 0.25 : 0.3),
    ice: mix(palette.background, palette.surface, 0.5),
    building: mix(palette.background, palette.surfaceAlt, isDark ? 0.8 : 0.6),
    buildingOutline: palette.line,
    road: palette.surface,
    roadMajor: isDark ? palette.surfaceAlt : palette.surface,
    roadCasing: palette.line,
    railway: palette.line,
    boundary: palette.textMuted,
    label: palette.text,
    labelMuted: palette.textMuted,
    waterLabel: mix(palette.textMuted, MAP_NATURE_TINTS.water, 0.4),
    labelHalo: palette.background,
  };
};

type PaintOverrides = Record<string, string>;

interface LayerColorRule {
  matches: (layer: MapStyleLayer) => boolean;
  paint: (colors: MapThemeColors) => PaintOverrides;
}

const idMatches =
  (pattern: RegExp) =>
  (layer: MapStyleLayer): boolean =>
    pattern.test(layer.id);

const label = (text: string, halo: string): PaintOverrides => ({
  'text-color': text,
  'text-halo-color': halo,
});

/** Ordered: the first rule matching a layer colors it; layers matching none keep their colors. */
const LAYER_COLOR_RULES: LayerColorRule[] = [
  {
    matches: (layer) => layer.type === 'background',
    paint: (c) => ({ 'background-color': c.land }),
  },
  {
    matches: idMatches(/^water_name|^waterway.*label/),
    paint: (c) => label(c.waterLabel, c.labelHalo),
  },
  { matches: idMatches(/^water$/), paint: (c) => ({ 'fill-color': c.water }) },
  { matches: idMatches(/^waterway/), paint: (c) => ({ 'line-color': c.water }) },
  { matches: idMatches(/park|wood/), paint: (c) => ({ 'fill-color': c.park }) },
  { matches: idMatches(/ice|glacier/), paint: (c) => ({ 'fill-color': c.ice }) },
  { matches: idMatches(/residential/), paint: (c) => ({ 'fill-color': c.residential }) },
  {
    matches: idMatches(/^building/),
    paint: (c) => ({ 'fill-color': c.building, 'fill-outline-color': c.buildingOutline }),
  },
  { matches: idMatches(/pier/), paint: (c) => ({ 'fill-color': c.land, 'line-color': c.land }) },
  {
    matches: idMatches(/^aeroway/),
    paint: (c) => ({ 'fill-color': c.road, 'line-color': c.road }),
  },
  { matches: idMatches(/dashline/), paint: (c) => ({ 'line-color': c.land }) },
  { matches: idMatches(/^railway/), paint: (c) => ({ 'line-color': c.railway }) },
  { matches: idMatches(/casing/), paint: (c) => ({ 'line-color': c.roadCasing }) },
  { matches: idMatches(/motorway|major/), paint: (c) => ({ 'line-color': c.roadMajor }) },
  { matches: idMatches(/^highway_(minor|path)/), paint: (c) => ({ 'line-color': c.road }) },
  { matches: idMatches(/^boundary/), paint: (c) => ({ 'line-color': c.boundary }) },
  {
    matches: (layer) => layer.type === 'symbol' && /^(highway-name|airport)/.test(layer.id),
    paint: (c) => label(c.labelMuted, c.labelHalo),
  },
  {
    matches: (layer) => layer.type === 'symbol' && /^(label|place)_/.test(layer.id),
    paint: (c) => label(c.label, c.labelHalo),
  },
];

/** Paint properties each layer type accepts: an override for another type is skipped. */
const PAINT_PREFIX_BY_TYPE: Record<string, string> = {
  background: 'background-',
  fill: 'fill-',
  line: 'line-',
  symbol: 'text-',
};

const TRANSLUCENT_COLOR = /^(?:rgba|hsla)\(.*,\s*([\d.]+)\s*\)$/i;

const alphaOf = (color: string): number => {
  const match = TRANSLUCENT_COLOR.exec(color.trim());
  return match ? Number(match[1]) : 1;
};

/** Index of the first output of a zoom expression, whose outputs then come every other item. */
const FIRST_OUTPUT_INDEX: Record<string, number> = { interpolate: 4, step: 2 };

/**
 * Puts a theme color in place of an original paint color, keeping its transparency and, for a
 * zoom `interpolate` / `step` expression, its stops (so roads still fade in at low zoom).
 * @param original the color value of the base style.
 * @param color the theme color, as `#RRGGBB`.
 * @returns the new paint value.
 */
const recolorValue = (original: unknown, color: string): unknown => {
  if (typeof original === 'string') {
    const alpha = alphaOf(original);
    return alpha < 1 ? withAlpha(color, alpha) : color;
  }
  const firstOutput =
    Array.isArray(original) && typeof original[0] === 'string'
      ? FIRST_OUTPUT_INDEX[original[0]]
      : undefined;
  if (!Array.isArray(original) || firstOutput === undefined) return color;
  return original.map((item, index) =>
    index >= firstOutput && (index - firstOutput) % 2 === 0 ? recolorValue(item, color) : item,
  );
};

const recolorLayer = (layer: MapStyleLayer, colors: MapThemeColors): MapStyleLayer => {
  const rule = LAYER_COLOR_RULES.find((candidate) => candidate.matches(layer));
  const prefix = PAINT_PREFIX_BY_TYPE[layer.type];
  if (!rule || !prefix) return layer;
  const overrides = Object.fromEntries(
    Object.entries(rule.paint(colors))
      .filter(([property]) => property.startsWith(prefix))
      .map(([property, color]) => [property, recolorValue(layer.paint?.[property], color)]),
  );
  return { ...layer, paint: { ...layer.paint, ...overrides } };
};

/**
 * Recolors a basemap style with the colors of an app palette. The base style is not changed.
 * @param base the downloaded style document (OpenFreeMap « positron » layer names).
 * @param palette raw colors of the active theme.
 * @returns a new style document drawn in the theme's colors.
 */
export const themeMapStyle = (base: MapStyleDocument, palette: Palette): MapStyleDocument => {
  const colors = mapThemeColors(palette);
  return { ...base, layers: base.layers.map((layer) => recolorLayer(layer, colors)) };
};
