import { parseLeafletPois } from '../utils/tilePois';
import {
  buildLeafletHtml,
  isLeafletUserMove,
  LeafletMapState,
  parseLeafletRegion,
} from '../utils/leafletMap';
import { MAP_STYLE_URLS } from '../constants';
import { PlaceItem } from '../types/carte';

/**
 * Exécute le vrai script de la carte Leaflet avec un faux `L`, pour vérifier son comportement
 * (centrage, marqueurs, messages envoyés à l'app) sans navigateur.
 */

interface LatLng {
  lat: number;
  lng: number;
}

type Handler = () => void;

interface FakeBounds {
  getNorthEast: () => LatLng;
  contains: (point: [number, number]) => boolean;
  pad: (ratio: number) => FakeBounds;
}

interface FakeMap {
  setView: jest.Mock;
  flyTo: jest.Mock;
  getZoom: () => number;
  getCenter: () => LatLng;
  getBounds: () => FakeBounds;
  distance: (a: LatLng, b: LatLng) => number;
  on: (event: string, handler: Handler) => FakeMap;
  getContainer: () => {
    classList: { add: (name: string) => void; remove: (name: string) => void };
  };
}

const boundsAround = (center: LatLng, halfSpan: number): FakeBounds => ({
  getNorthEast: () => ({ lat: center.lat + halfSpan, lng: center.lng + halfSpan }),
  contains: ([lat, lng]: [number, number]) =>
    Math.abs(lat - center.lat) <= halfSpan && Math.abs(lng - center.lng) <= halfSpan,
  // Comme Leaflet : chaque bord s'éloigne de `ratio` fois la largeur.
  pad: (ratio: number) => boundsAround(center, halfSpan * (1 + 2 * ratio)),
});

const makePlace = (id: string, latitude: number, longitude: number): PlaceItem => ({
  id,
  title: `Lieu ${id}`,
  category: 'resto',
  latitude,
  longitude,
  address: '1 rue du Test',
  rating: 4,
  reviewsCount: 1,
});

const baseState: LeafletMapState = {
  places: [],
  selectedPlaceId: null,
  center: { latitude: 46.6, longitude: 1.88, zoomLevel: 6 },
  centerVersion: 0,
  userLocation: null,
};

const loadMap = (state: LeafletMapState) => {
  const handlers: Record<string, Handler[]> = {};
  const containerClasses = new Set<string>();
  const container = {
    classList: {
      add: (name: string) => containerClasses.add(name),
      remove: (name: string) => containerClasses.delete(name),
    },
  };
  const icons: { html: string; className?: string }[] = [];
  const view = { center: { lat: 0, lng: 0 } as LatLng, zoom: 0 };
  const map: FakeMap = {
    setView: jest.fn((center: [number, number], zoom: number): FakeMap => {
      view.center = { lat: center[0], lng: center[1] };
      view.zoom = zoom;
      return map;
    }),
    flyTo: jest.fn(),
    getZoom: () => view.zoom,
    getCenter: () => view.center,
    // Écran factice : 0,2° de côté autour du centre.
    getBounds: () => boundsAround(view.center, 0.1),
    // Distance factice : 1 degré = 100 km.
    distance: (a: LatLng, b: LatLng) => Math.hypot(a.lat - b.lat, a.lng - b.lng) * 100_000,
    on: (event: string, handler: Handler) => {
      (handlers[event] ??= []).push(handler);
      return map;
    },
    getContainer: () => container,
  };
  interface FakeMarker {
    latlng: [number, number];
    icon: { html: string; className?: string };
    classes: Set<string>;
    setIcon: jest.Mock;
    setLatLng: jest.Mock;
  }
  const markers: FakeMarker[] = [];
  const removedMarkers: FakeMarker[] = [];
  const glHandlers: Record<string, Handler[]> = {};
  const gl = {
    on: (event: string, handler: Handler) => {
      (glHandlers[event] ??= []).push(handler);
    },
    getLayer: jest.fn((): unknown => undefined),
    getSource: jest.fn((): unknown => ({})),
    addLayer: jest.fn(),
    querySourceFeatures: jest.fn((): unknown[] => []),
  };
  const basemap = jest.fn(() => ({ addTo: jest.fn(), getMaplibreMap: () => gl }));
  const layer = () => ({
    addTo: () => layer(),
    clearLayers: jest.fn(),
    removeLayer: (marker: FakeMarker) => removedMarkers.push(marker),
  });
  const L = {
    map: () => map,
    layerGroup: layer,
    maplibreGL: basemap,
    divIcon: (options: { html: string; className?: string }) => {
      icons.push(options);
      return options;
    },
    marker: (latlng: [number, number], options: { icon: { html: string; className?: string } }) => {
      const classes = new Set<string>();
      const marker = {
        latlng,
        icon: options.icon,
        classes,
        setIcon: jest.fn((icon: { html: string; className?: string }) => {
          marker.icon = icon;
        }),
        setLatLng: jest.fn(),
        getElement: () => ({
          classList: { add: (name: string) => classes.add(name) },
        }),
        addTo: () => marker,
        on: jest.fn(),
      };
      markers.push(marker);
      return marker;
    },
  };
  const postMessage = jest.fn();
  const listeners: ((event: { source: unknown; data: unknown }) => void)[] = [];
  const parent = {};
  const fakeWindow = {
    ReactNativeWebView: { postMessage },
    parent,
    addEventListener: (
      _type: string,
      listener: (event: { source: unknown; data: unknown }) => void,
    ) => listeners.push(listener),
  };

  const html = buildLeafletHtml(MAP_STYLE_URLS.dark, state);
  const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const script = inlineScripts[inlineScripts.length - 1];
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function('L', 'window', script)(L, fakeWindow);

  const update = (next: LeafletMapState) =>
    listeners.forEach((listener) =>
      listener({ source: parent, data: JSON.stringify({ type: 'UPDATE_MAP', ...next }) }),
    );
  const moveTo = (lat: number, lng: number, zoom: number) => {
    view.center = { lat, lng };
    view.zoom = zoom;
    (handlers.moveend ?? []).forEach((handler) => handler());
  };
  const regions = () =>
    postMessage.mock.calls
      .map(([data]: [string]) => parseLeafletRegion(data))
      .filter((region): region is NonNullable<typeof region> => region !== null);

  const fireMap = (event: string) => (handlers[event] ?? []).forEach((handler) => handler());
  const userMoves = () =>
    postMessage.mock.calls.filter(([data]: [string]) => isLeafletUserMove(data)).length;

  const fireGl = (event: string) => (glHandlers[event] ?? []).forEach((handler) => handler());
  const poiMessages = () =>
    postMessage.mock.calls
      .map(([data]: [string]) => parseLeafletPois(data))
      .filter((pois): pois is NonNullable<typeof pois> => pois !== null);

  const zoomTo = (zoom: number) => {
    view.zoom = zoom;
    (handlers.zoomend ?? []).forEach((handler) => handler());
  };

  return {
    map,
    markers,
    removedMarkers,
    basemap,
    update,
    moveTo,
    regions,
    fireMap,
    userMoves,
    gl,
    fireGl,
    poiMessages,
    icons,
    containerClasses,
    zoomTo,
  };
};

describe('Carte Leaflet — centrage', () => {
  test('ne recentre pas la carte quand seuls les lieux ou la sélection changent', () => {
    const { map, update } = loadMap(baseState);

    update({ ...baseState, places: [makePlace('a', 43.6, 1.44)] });
    update({ ...baseState, places: [makePlace('a', 43.6, 1.44)], selectedPlaceId: 'a' });

    expect(map.flyTo).not.toHaveBeenCalled();
  });

  test('recentre quand une nouvelle demande de centrage arrive, même vers le même point', () => {
    const { map, update } = loadMap(baseState);
    const toulouse = { latitude: 43.6, longitude: 1.44, zoomLevel: 14 };

    update({ ...baseState, center: toulouse, centerVersion: 1 });
    update({ ...baseState, center: toulouse, centerVersion: 1 });
    expect(map.flyTo).toHaveBeenCalledTimes(1);
    expect(map.flyTo).toHaveBeenLastCalledWith([43.6, 1.44], 14);

    // L'utilisateur reclique sur le même lieu après avoir déplacé la carte.
    update({ ...baseState, center: toulouse, centerVersion: 2 });
    expect(map.flyTo).toHaveBeenCalledTimes(2);
  });
});

describe('Leaflet map: moved by the user', () => {
  const toulouse = { latitude: 43.6, longitude: 1.44, zoomLevel: 14 };

  test('says so when they drag it or zoom, not when it is centred by the app', () => {
    const { map, update, fireMap, userMoves } = loadMap(baseState);
    map.flyTo.mockImplementation(() => fireMap('movestart'));
    update({ ...baseState, center: toulouse, centerVersion: 1 });
    fireMap('moveend');
    expect(userMoves()).toBe(0);
    fireMap('movestart');
    expect(userMoves()).toBe(1);
  });

  test('says so when they catch it on its way', () => {
    const { map, update, fireMap, userMoves } = loadMap(baseState);
    map.flyTo.mockImplementation(() => fireMap('movestart'));
    update({ ...baseState, center: toulouse, centerVersion: 1 });
    fireMap('dragstart');
    expect(userMoves()).toBe(1);
  });
});

describe('Carte Leaflet — zone visible', () => {
  test('signale la zone visible au chargement puis à chaque déplacement', () => {
    const { regions, moveTo } = loadMap(baseState);

    expect(regions()).toEqual([
      expect.objectContaining({ latitude: 46.6, longitude: 1.88, zoomLevel: 6 }),
    ]);

    moveTo(43.6, 1.44, 13);

    const last = regions().at(-1);
    expect(last).toEqual(
      expect.objectContaining({ latitude: 43.6, longitude: 1.44, zoomLevel: 13 }),
    );
    // Rayon = distance centre → coin nord-est (0.1° en lat et en lng avec la fausse distance).
    expect(last?.radiusM).toBeCloseTo(Math.hypot(0.1, 0.1) * 100_000, -1);
  });

  test('affiche un marqueur par lieu reçu', () => {
    const { markers, update } = loadMap(baseState);

    update({ ...baseState, places: [makePlace('a', 43.6, 1.44), makePlace('b', 43.57, 1.45)] });

    expect(markers.map((m) => m.latlng)).toEqual([
      [43.6, 1.44],
      [43.57, 1.45],
    ]);
  });
});

describe('Carte Leaflet — fond de carte', () => {
  test('dessine le style vectoriel OpenFreeMap avec son attribution', () => {
    const { basemap } = loadMap(baseState);

    expect(basemap).toHaveBeenCalledWith({
      style: 'https://tiles.openfreemap.org/styles/dark',
      attributionControl: { customAttribution: expect.stringContaining('OpenFreeMap') },
    });
  });
});

describe('parseLeafletRegion', () => {
  test('ignore les messages invalides ou incomplets', () => {
    expect(parseLeafletRegion('pas du json')).toBeNull();
    expect(parseLeafletRegion(JSON.stringify({ type: 'SELECT_PLACE', id: 'a' }))).toBeNull();
    expect(
      parseLeafletRegion(JSON.stringify({ type: 'REGION_CHANGE', latitude: 1, longitude: 'x' })),
    ).toBeNull();
    expect(parseLeafletRegion({ type: 'REGION_CHANGE' })).toBeNull();
  });
});

describe('Carte Leaflet — lieux des tuiles', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('ajoute une couche invisible qui charge les lieux des tuiles', () => {
    const { gl, fireGl } = loadMap(baseState);

    fireGl('styledata');

    expect(gl.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'crazer-tile-pois',
        type: 'circle',
        source: 'openmaptiles',
        'source-layer': 'poi',
        minzoom: 14,
        paint: { 'circle-radius': 1, 'circle-opacity': 0 },
      }),
    );
  });

  test('envoie les lieux nommés et retenus de la zone visible, sans doublon, une fois la carte immobile', () => {
    const { gl, fireGl, moveTo, poiMessages } = loadMap(baseState);
    moveTo(43.6, 1.44, 15);
    const feature = (
      id: number | undefined,
      name: string | undefined,
      lat: number,
      lng: number,
    ) => ({
      id,
      properties: { name, subclass: 'restaurant', class: 'restaurant' },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    });
    gl.querySourceFeatures.mockReturnValue([
      feature(1, 'Chez Paul', 43.6, 1.44),
      feature(1, 'Chez Paul', 43.6, 1.44),
      feature(2, undefined, 43.6, 1.44),
      feature(3, 'Loin', 44.5, 1.44),
      feature(undefined, 'Sans id', 43.61, 1.45),
      {
        id: 4,
        properties: { name: 'Arrêt de bus', subclass: 'bus_stop', class: 'bus' },
        geometry: { type: 'Point', coordinates: [1.44, 43.6] },
      },
    ]);

    fireGl('idle');
    jest.advanceTimersByTime(300);

    expect(poiMessages().at(-1)).toEqual([
      { id: '1', name: 'Chez Paul', kind: 'restaurant', latitude: 43.6, longitude: 1.44 },
      {
        id: 'Sans id@43.61000,1.45000',
        name: 'Sans id',
        kind: 'restaurant',
        latitude: 43.61,
        longitude: 1.45,
      },
    ]);
  });

  test('envoie tous les lieux retenus des tuiles, les plus importants d’abord', () => {
    const { gl, fireGl, moveTo, poiMessages } = loadMap(baseState);
    moveTo(43.6, 1.44, 16);
    const feature = (id: number, rank: number) => ({
      id,
      properties: { name: `Lieu ${id}`, subclass: 'restaurant', class: 'restaurant', rank },
      geometry: { type: 'Point', coordinates: [1.44, 43.6] },
    });
    const minor = Array.from({ length: 300 }, (_, index) => feature(index + 1, 50));
    gl.querySourceFeatures.mockReturnValue([...minor, feature(1000, 1)]);

    fireGl('idle');
    jest.advanceTimersByTime(300);

    const pois = poiMessages().at(-1) ?? [];
    expect(pois).toHaveLength(301);
    expect(pois[0]).toMatchObject({ id: '1000', rank: 1 });
  });

  test('lit aussi les lieux autour de l’écran, après ceux de l’écran', () => {
    const { gl, fireGl, moveTo, poiMessages } = loadMap(baseState);
    moveTo(43.6, 1.44, 16);
    const feature = (id: number, lat: number, rank: number) => ({
      id,
      properties: { name: `Lieu ${id}`, subclass: 'restaurant', class: 'restaurant', rank },
      geometry: { type: 'Point', coordinates: [1.44, lat] },
    });
    gl.querySourceFeatures.mockReturnValue([
      feature(1, 43.75, 1), // une demi-largeur d'écran au nord
      feature(2, 43.6, 20), // à l'écran
      feature(3, 44.5, 1), // trop loin
    ]);

    fireGl('idle');
    jest.advanceTimersByTime(300);

    expect(poiMessages().at(-1)).toEqual([
      expect.objectContaining({ id: '2' }),
      expect.objectContaining({ id: '1', isOffscreen: true }),
    ]);
    expect(poiMessages().at(-1)?.[0]).not.toHaveProperty('isOffscreen');
  });

  test('n’envoie pas deux fois les mêmes lieux : l’app n’a rien à retraiter', () => {
    const { gl, fireGl, moveTo, poiMessages } = loadMap(baseState);
    moveTo(43.6, 1.44, 16);
    const feature = (id: number, lat: number) => ({
      id,
      properties: { name: `Lieu ${id}`, subclass: 'restaurant', class: 'restaurant' },
      geometry: { type: 'Point', coordinates: [1.44, lat] },
    });
    gl.querySourceFeatures.mockReturnValue([feature(1, 43.6), feature(2, 43.61)]);

    fireGl('idle');
    jest.advanceTimersByTime(300);
    fireGl('idle');
    jest.advanceTimersByTime(300);

    expect(poiMessages()).toHaveLength(1);
  });

  test('renvoie les lieux dès qu’ils changent, et aussi quand on revient à un ensemble déjà envoyé', () => {
    const { gl, fireGl, moveTo, poiMessages } = loadMap(baseState);
    moveTo(43.6, 1.44, 16);
    const feature = (id: number) => ({
      id,
      properties: { name: `Lieu ${id}`, subclass: 'restaurant', class: 'restaurant' },
      geometry: { type: 'Point', coordinates: [1.44, 43.6] },
    });
    const readOnIdle = (features: unknown[]) => {
      gl.querySourceFeatures.mockReturnValue(features);
      fireGl('idle');
      jest.advanceTimersByTime(300);
    };

    readOnIdle([feature(1)]);
    readOnIdle([feature(1), feature(2)]);
    readOnIdle([feature(1)]);

    expect(poiMessages().map((pois) => pois.length)).toEqual([1, 2, 1]);
  });

  test('renvoie les lieux quand le même ensemble réapparaît après un dézoom', () => {
    const { gl, fireGl, moveTo, poiMessages } = loadMap(baseState);
    gl.querySourceFeatures.mockReturnValue([
      {
        id: 1,
        properties: { name: 'Lieu 1', subclass: 'restaurant', class: 'restaurant' },
        geometry: { type: 'Point', coordinates: [1.44, 43.6] },
      },
    ]);

    moveTo(43.6, 1.44, 16);
    fireGl('idle');
    jest.advanceTimersByTime(300);
    moveTo(43.6, 1.44, 10);
    fireGl('idle');
    jest.advanceTimersByTime(300);
    moveTo(43.6, 1.44, 16);
    fireGl('idle');
    jest.advanceTimersByTime(300);

    expect(poiMessages().map((pois) => pois.length)).toEqual([1, 0, 1]);
  });

  test('n’envoie aucun lieu quand la carte est trop dézoomée', () => {
    const { gl, fireGl, poiMessages } = loadMap(baseState);
    gl.querySourceFeatures.mockReturnValue([
      {
        id: 1,
        properties: { name: 'X', subclass: 'bar' },
        geometry: { type: 'Point', coordinates: [1.88, 46.6] },
      },
    ]);

    fireGl('idle');
    jest.advanceTimersByTime(300);

    expect(poiMessages().at(-1)).toEqual([]);
    expect(gl.querySourceFeatures).not.toHaveBeenCalled();
  });
});

describe('Carte Leaflet — pins et noms', () => {
  test('dessine des pins de 26 px avec le nom du lieu, échappé', () => {
    const { icons, update } = loadMap(baseState);

    update({
      ...baseState,
      places: [{ ...makePlace('a', 43.6, 1.44), title: 'Chez <b>Paul</b>' }],
    });

    const html = icons.at(-1)?.html ?? '';
    expect(html).toContain('marker-label');
    expect(html).toContain('Chez &lt;b&gt;Paul&lt;/b&gt;');
    expect(html).not.toContain('<b>');
  });

  test('n’écrit pas le nom d’un lieu Google sur la carte', () => {
    const { icons, update } = loadMap(baseState);

    update({
      ...baseState,
      places: [{ ...makePlace('g', 43.6, 1.44), title: 'Lieu Google', googlePlaceId: 'ChIJ1' }],
    });

    expect(icons.at(-1)?.html).not.toContain('marker-label');
  });

  test('affiche les noms à partir du zoom de quartier, toujours celui du lieu sélectionné', () => {
    const { icons, update, zoomTo, containerClasses } = loadMap(baseState);
    expect(containerClasses.has('show-labels')).toBe(false);

    zoomTo(15);
    expect(containerClasses.has('show-labels')).toBe(true);
    zoomTo(13);
    expect(containerClasses.has('show-labels')).toBe(false);

    update({ ...baseState, places: [makePlace('a', 43.6, 1.44)], selectedPlaceId: 'a' });
    expect(icons.at(-1)?.html).toContain('marker-label selected');
  });

  test('montre les pins à partir du zoom de quartier, toujours celui du lieu sélectionné', () => {
    const { icons, update, zoomTo, containerClasses } = loadMap(baseState);
    expect(containerClasses.has('show-pins')).toBe(false);

    zoomTo(14);
    expect(containerClasses.has('show-pins')).toBe(true);
    zoomTo(12);
    expect(containerClasses.has('show-pins')).toBe(false);

    update({ ...baseState, places: [makePlace('a', 43.6, 1.44)], selectedPlaceId: 'a' });
    expect(icons.at(-1)?.className).toContain('selected-pin');
  });
});

describe('Carte Leaflet — fondu des pins', () => {
  afterEach(() => jest.useRealTimers());

  test('garde les pins déjà affichés au lieu de les redessiner', () => {
    const { markers, update } = loadMap(baseState);
    const places = [makePlace('a', 43.6, 1.44), makePlace('b', 43.61, 1.45)];

    update({ ...baseState, places });
    update({ ...baseState, places: [...places, makePlace('c', 43.62, 1.46)] });

    expect(markers.map((marker) => marker.latlng)).toEqual([
      [43.6, 1.44],
      [43.61, 1.45],
      [43.62, 1.46],
    ]);
    expect(markers[0].icon.className).toBe('place-pin');
  });

  test('met à jour un pin modifié sans rejouer son apparition', () => {
    const { markers, update } = loadMap(baseState);
    const places = [makePlace('a', 43.6, 1.44)];

    update({ ...baseState, places });
    update({ ...baseState, places, selectedPlaceId: 'a' });

    expect(markers).toHaveLength(1);
    expect(markers[0].setIcon).toHaveBeenCalledTimes(1);
    expect(markers[0].icon.className).toBe('place-pin pin-static selected-pin');
  });

  test('fait disparaître en fondu un lieu qui quitte la carte', () => {
    jest.useFakeTimers();
    const { markers, removedMarkers, update } = loadMap(baseState);

    update({ ...baseState, places: [makePlace('a', 43.6, 1.44), makePlace('b', 43.61, 1.45)] });
    update({ ...baseState, places: [makePlace('b', 43.61, 1.45)] });

    expect(markers[0].classes.has('pin-leaving')).toBe(true);
    expect(removedMarkers).toHaveLength(0);
    jest.advanceTimersByTime(250);
    expect(removedMarkers).toEqual([markers[0]]);
  });

  test('redonne un pin en train de disparaître quand le lieu revient', () => {
    jest.useFakeTimers();
    const { markers, removedMarkers, update } = loadMap(baseState);
    const place = makePlace('a', 43.6, 1.44);

    update({ ...baseState, places: [place] });
    update({ ...baseState, places: [] });
    update({ ...baseState, places: [place] });
    jest.advanceTimersByTime(250);

    expect(removedMarkers).toEqual([markers[0]]);
    expect(markers).toHaveLength(2);
  });
});
