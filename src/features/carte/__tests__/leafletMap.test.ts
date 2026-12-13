import {
  buildLeafletHtml,
  buildLeafletUpdateScript,
  LeafletMapState,
  parseLeafletSelection,
  serializeForScript,
  withReportedView,
} from '../utils/leafletMap';
import { MAP_STYLE_URLS } from '../constants';
import { PlaceItem } from '../types/carte';
import { BASE_MAP_STYLE } from '../__fixtures__/baseMapStyle';

const maliciousPlace: PlaceItem = {
  id: 'evil',
  title: '</script><script>window.pwned = true</script>',
  category: 'bar',
  latitude: 48.85,
  longitude: 2.35,
  address: '1 rue du Test',
  rating: 4,
  reviewsCount: 1,
};

const state: LeafletMapState = {
  places: [maliciousPlace],
  selectedPlaceId: null,
  center: { latitude: 48.85, longitude: 2.35, zoomLevel: 13 },
  centerVersion: 0,
  userLocation: null,
};

describe('serializeForScript', () => {
  test('échappe les chevrons pour ne jamais fermer la balise <script>', () => {
    const serialized = serializeForScript({ title: '</script><b>' });
    expect(serialized).not.toContain('<');
    expect(JSON.parse(serialized)).toEqual({ title: '</script><b>' });
  });

  test('échappe les séparateurs de ligne Unicode U+2028 / U+2029', () => {
    const serialized = serializeForScript('a\u2028b\u2029c');
    expect(serialized).not.toMatch(/[\u2028\u2029]/);
    expect(JSON.parse(serialized)).toBe('a\u2028b\u2029c');
  });
});

describe('buildLeafletHtml', () => {
  it('fades a pin in only while pins are shown, so a pin added below the minimum zoom never flashes', () => {
    const html = buildLeafletHtml(MAP_STYLE_URLS.dark, state);

    expect(html).not.toMatch(/(?<!show-pins )\.place-pin\s*\{[^}]*animation:\s*pin-fade-in/);
    expect(html).toMatch(/#map\.show-pins\s+\.place-pin\s*\{[^}]*animation:\s*pin-fade-in/);
  });

  test('draws an OpenFreeMap style from its URL', () => {
    expect(buildLeafletHtml(MAP_STYLE_URLS.dark, state)).toContain(
      `"style":${JSON.stringify(MAP_STYLE_URLS.dark)}`,
    );
  });

  test('draws a style document built by the app (theme colors)', () => {
    const html = buildLeafletHtml(BASE_MAP_STYLE, state);
    expect(html).toContain(`"style":${serializeForScript(BASE_MAP_STYLE)}`);
  });

  test("n'injecte pas de balise <script> venant du nom d'un lieu", () => {
    const html = buildLeafletHtml(MAP_STYLE_URLS.dark, state);
    expect(html).not.toContain('<script>window.pwned');
    // Only the template tags exist: leaflet.js, maplibre-gl.js, the binding and the inline script.
    expect(html.match(/<\/script>/g)).toHaveLength(4);
  });

  test("relaie les clics vers la page parente quand il n'y a pas de WebView native (web)", () => {
    const html = buildLeafletHtml(MAP_STYLE_URLS.liberty, state);
    expect(html).toContain('window.ReactNativeWebView');
    expect(html).toContain('window.parent.postMessage');
  });

  test('accepte les mises à jour envoyées par la page parente (web)', () => {
    const html = buildLeafletHtml(MAP_STYLE_URLS.liberty, state);
    expect(html).toContain("addEventListener('message'");
    expect(html).toContain('UPDATE_MAP');
  });
});

describe('buildLeafletUpdateScript', () => {
  test('échappe aussi les données injectées dans la WebView', () => {
    expect(buildLeafletUpdateScript(state)).not.toContain('</script>');
  });
});

describe('parseLeafletSelection', () => {
  test("retourne l'id du lieu sélectionné", () => {
    expect(parseLeafletSelection(JSON.stringify({ type: 'SELECT_PLACE', id: 'p1' }))).toBe('p1');
    expect(parseLeafletSelection(JSON.stringify({ type: 'SELECT_POI', id: 'p2' }))).toBe('p2');
  });

  test('ignore les messages invalides ou étrangers', () => {
    expect(parseLeafletSelection('pas du json')).toBeNull();
    expect(parseLeafletSelection(JSON.stringify({ type: 'AUTRE', id: 'x' }))).toBeNull();
    expect(parseLeafletSelection(JSON.stringify({ type: 'SELECT_PLACE', id: 42 }))).toBeNull();
    expect(parseLeafletSelection({ type: 'SELECT_PLACE', id: 'objet' })).toBeNull();
  });
});

describe('withReportedView', () => {
  const view = { region: { latitude: 43.6, longitude: 1.44, zoomLevel: 13 }, centerVersion: 0 };

  test('rebuilds the map where the user left it', () => {
    const rebuilt = withReportedView({ ...state, centerVersion: 0 }, view);
    expect(rebuilt.center).toEqual(view.region);
  });

  test('keeps a recentring asked after that view', () => {
    const recentred = { ...state, centerVersion: 1 };
    expect(withReportedView(recentred, view)).toBe(recentred);
  });

  test('keeps the state when the map has not reported a view yet', () => {
    expect(withReportedView(state, null)).toBe(state);
  });
});
