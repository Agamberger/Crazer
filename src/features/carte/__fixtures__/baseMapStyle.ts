import { MapStyleDocument } from '../utils/themedMapStyle';

/** A short extract of the OpenFreeMap « positron » style: one layer per basemap role. */
export const BASE_MAP_STYLE: MapStyleDocument = {
  version: 8,
  sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': 'rgb(242,243,240)' } },
    { id: 'park', type: 'fill', paint: { 'fill-color': 'rgb(230, 233, 229)' } },
    { id: 'water', type: 'fill', paint: { 'fill-color': 'rgb(194, 200, 202)' } },
    { id: 'waterway', type: 'line', paint: { 'line-color': 'hsl(195,17%,78%)' } },
    {
      id: 'building',
      type: 'fill',
      paint: { 'fill-color': 'rgb(234, 234, 229)', 'fill-outline-color': 'rgb(219, 219, 218)' },
    },
    { id: 'road_area_pier', type: 'fill', paint: { 'fill-color': 'rgb(242,243,240)' } },
    {
      id: 'highway_minor',
      type: 'line',
      paint: { 'line-color': 'hsl(0,0%,88%)', 'line-width': 2 },
    },
    { id: 'highway_major_casing', type: 'line', paint: { 'line-color': 'rgb(213, 213, 213)' } },
    {
      id: 'highway_motorway_inner',
      type: 'line',
      paint: {
        'line-color': ['interpolate', ['linear'], ['zoom'], 5.8, 'hsla(0,0%,85%,0.53)', 6, '#fff'],
      },
    },
    { id: 'highway_major_subtle', type: 'line', paint: { 'line-color': 'hsla(0,0%,85%,0.69)' } },
    { id: 'railway_dashline', type: 'line', paint: { 'line-color': '#fafafa' } },
    { id: 'railway', type: 'line', paint: { 'line-color': '#dddddd' } },
    { id: 'boundary_2', type: 'line', paint: { 'line-color': 'hsl(0,0%,70%)' } },
    {
      id: 'water_name_line_label',
      type: 'symbol',
      paint: { 'text-color': '#495e91', 'text-halo-color': 'rgba(255,255,255,0.7)' },
    },
    { id: 'highway-name-minor', type: 'symbol', paint: { 'text-color': '#666' } },
    { id: 'highway-shield-non-us', type: 'symbol', layout: { 'icon-image': 'road_{ref_length}' } },
    {
      id: 'label_city',
      type: 'symbol',
      paint: { 'text-color': '#000', 'text-halo-color': '#fff' },
    },
  ],
};
