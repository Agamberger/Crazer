import { contrastRatio, PALETTES, THEME_NAMES, withAlpha } from '@/shared/theme';
import {
  isMapStyleDocument,
  mapThemeColors,
  MapStyleDocument,
  MapStyleLayer,
  themeMapStyle,
} from '../utils/themedMapStyle';
import { BASE_MAP_STYLE } from '../__fixtures__/baseMapStyle';

const layer = (style: MapStyleDocument, id: string): MapStyleLayer => {
  const found = style.layers.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`No layer ${id}`);
  return found;
};

describe('isMapStyleDocument', () => {
  it('accepts a version 8 style', () => {
    expect(isMapStyleDocument(BASE_MAP_STYLE)).toBe(true);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['another version', { version: 7, layers: [] }],
    ['missing layers', { version: 8 }],
    ['a layer without id', { version: 8, layers: [{ type: 'fill' }] }],
    [
      'a paint that is not an object',
      { version: 8, layers: [{ id: 'a', type: 'fill', paint: 3 }] },
    ],
  ])('rejects %s', (_label, value) => {
    expect(isMapStyleDocument(value)).toBe(false);
  });
});

describe('themeMapStyle', () => {
  const night = PALETTES.night;
  const colors = mapThemeColors(night);
  const themed = themeMapStyle(BASE_MAP_STYLE, night);

  it('paints the land with the app background', () => {
    expect(layer(themed, 'background').paint?.['background-color']).toBe(night.background);
  });

  it('paints water, parks, buildings and roads with their theme colors', () => {
    expect(layer(themed, 'water').paint?.['fill-color']).toBe(colors.water);
    expect(layer(themed, 'waterway').paint?.['line-color']).toBe(colors.water);
    expect(layer(themed, 'park').paint?.['fill-color']).toBe(colors.park);
    expect(layer(themed, 'building').paint).toEqual({
      'fill-color': colors.building,
      'fill-outline-color': colors.buildingOutline,
    });
    expect(layer(themed, 'highway_minor').paint?.['line-color']).toBe(colors.road);
    expect(layer(themed, 'highway_major_casing').paint?.['line-color']).toBe(colors.roadCasing);
    expect(layer(themed, 'railway').paint?.['line-color']).toBe(colors.railway);
    expect(layer(themed, 'railway_dashline').paint?.['line-color']).toBe(colors.land);
    expect(layer(themed, 'boundary_2').paint?.['line-color']).toBe(colors.boundary);
  });

  it('keeps the zoom fade and the transparency of the base colors', () => {
    expect(layer(themed, 'highway_motorway_inner').paint?.['line-color']).toEqual([
      'interpolate',
      ['linear'],
      ['zoom'],
      5.8,
      withAlpha(colors.roadMajor, 0.53),
      6,
      colors.roadMajor,
    ]);
    expect(layer(themed, 'highway_major_subtle').paint?.['line-color']).toBe(
      withAlpha(colors.roadMajor, 0.69),
    );
  });

  it('colors labels with the text colors over a halo of the background', () => {
    expect(layer(themed, 'label_city').paint).toEqual({
      'text-color': night.text,
      'text-halo-color': night.background,
    });
    expect(layer(themed, 'highway-name-minor').paint?.['text-color']).toBe(night.textMuted);
    expect(layer(themed, 'water_name_line_label').paint?.['text-color']).toBe(colors.waterLabel);
  });

  it('keeps the other paint properties and the layers it has no color for', () => {
    expect(layer(themed, 'highway_minor').paint?.['line-width']).toBe(2);
    expect(layer(themed, 'highway-shield-non-us')).toBe(
      layer(BASE_MAP_STYLE, 'highway-shield-non-us'),
    );
  });

  it('only sets paint properties the layer type accepts', () => {
    expect(layer(themed, 'road_area_pier').paint).toEqual({ 'fill-color': colors.land });
  });

  it('keeps the sources and does not change the base style', () => {
    expect(themed.sources).toBe(BASE_MAP_STYLE.sources);
    expect(layer(BASE_MAP_STYLE, 'background').paint?.['background-color']).toBe(
      'rgb(242,243,240)',
    );
  });

  it.each(THEME_NAMES)('keeps the place names readable on the %s land', (name) => {
    const themeColors = mapThemeColors(PALETTES[name]);
    expect(contrastRatio(themeColors.label, themeColors.land)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(themeColors.labelMuted, themeColors.land)).toBeGreaterThanOrEqual(3);
  });

  it('gives each theme its own map', () => {
    const lands = THEME_NAMES.map((name) => mapThemeColors(PALETTES[name]).land);
    expect(new Set(lands).size).toBe(THEME_NAMES.length);
  });
});
