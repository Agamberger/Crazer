import { Platform } from 'react-native';
import {
  buildDetailsQuery,
  categoryOfOsmTags,
  categoryOfOsmValue,
  clearOsmPlacesCache,
  fetchOsmPlaceDetails,
  OVERPASS_API_URLS,
  OVERPASS_CLIENT_TIMEOUT_MS,
  tagsToDetails,
} from '../services/osmPlacesService';
import { distanceM, findSamePlace, mergeOsmPlaces } from '../utils/placeMerge';
import { parseLeafletPois, parseTilePoiFeature, tilePoisToPlaces } from '../utils/tilePois';
import { PlaceItem } from '../types/carte';

jest.mock('../services/osmDetailsRepository', () => ({
  readStoredOsmDetails: jest.fn().mockResolvedValue(null),
  saveOsmDetails: jest.fn().mockResolvedValue(undefined),
}));

const TAGS = {
  name: 'Le Comptoir',
  amenity: 'restaurant',
  cuisine: 'french;wine',
  'addr:housenumber': '12',
  'addr:street': 'Rue X',
  'addr:postcode': '75001',
  'addr:city': 'Paris',
  opening_hours: 'Mo-Sa 12:00-23:00',
  phone: '+33 1 02',
  website: 'https://comptoir.fr',
};

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body),
  }) as unknown as Response;

describe('OSM categories', () => {
  it('maps OSM tags and values to Crazer categories', () => {
    expect(categoryOfOsmTags({ amenity: 'pub' })).toBe('bar');
    expect(categoryOfOsmTags({ tourism: 'museum' })).toBe('culture');
    expect(categoryOfOsmTags({ amenity: 'bank' })).toBeNull();
    expect(categoryOfOsmValue('bowling_alley')).toBe('activite');
    expect(categoryOfOsmValue('park')).toBe('nature');
    expect(categoryOfOsmValue('pharmacy')).toBeNull();
  });
});

describe('OSM card details', () => {
  const originalFetch = global.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    clearOsmPlacesCache();
    fetchMock = jest.fn();
    global.fetch = fetchMock;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('looks the place up by its exact name around its position, quotes escaped, then its town', () => {
    expect(buildDetailsQuery({ name: 'Le "Bar"' }, 43.58, 1.45)).toBe(
      '[out:json][timeout:25];nwr(around:60,43.580000,1.450000)["name"="Le \\"Bar\\""];out tags 1;' +
        'is_in(43.580000,1.450000)->.a;area.a["boundary"="administrative"]["admin_level"="8"];out tags 1;',
    );
  });

  it('looks the place up by its OSM element when its id is known', () => {
    expect(buildDetailsQuery({ element: { type: 'way', id: 42 } }, 43.58, 1.45)).toMatch(
      /^\[out:json\]\[timeout:25\];way\(42\);out tags 1;is_in/,
    );
  });

  it('turns tags into address, hours, phone, website and cuisine', () => {
    expect(tagsToDetails(TAGS)).toEqual({
      address: '12 Rue X, 75001 Paris',
      openingHours: ['Mo-Sa 12:00-23:00'],
      phone: '+33 1 02',
      website: 'https://comptoir.fr',
      frenchName: undefined,
      socialLinks: [],
      cuisines: ['french', 'wine'],
      products: [],
      features: [],
    });
    expect(tagsToDetails({ name: 'X' })).toEqual({
      address: undefined,
      openingHours: undefined,
      phone: undefined,
      website: undefined,
      frenchName: undefined,
      socialLinks: [],
      cuisines: [],
      products: [],
      features: [],
    });
  });

  it('fetches the details once and caches them for the session', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { elements: [{ type: 'node', id: 1, tags: TAGS }] }),
    );

    const first = await fetchOsmPlaceDetails('osm-tile/1', 'Le Comptoir', 48.86, 2.35);
    const second = await fetchOsmPlaceDetails('osm-tile/1', 'Le Comptoir', 48.86, 2.35);

    expect(first).toMatchObject({ address: '12 Rue X, 75001 Paris' });
    expect(second).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(OVERPASS_API_URLS[0]);
    expect(String(init.body)).toMatch(/^data=/);
  });

  it('names the app on a phone: Overpass refuses the default name of Android', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { elements: [] }));
    const nameSentOn = async (os: typeof Platform.OS) => {
      const platform = jest.replaceProperty(Platform, 'OS', os);
      fetchMock.mockClear();
      await fetchOsmPlaceDetails(`osm-tile/name-${os}`, 'Le Comptoir', 48.86, 2.35);
      platform.restore();
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      return new Headers(init.headers).get('User-Agent');
    };

    expect(await nameSentOn('android')).toBe('Crazer');
    expect(await nameSentOn('web')).toBeNull();
  });

  it('looks the place up by name and position when its element id no longer exists', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { elements: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { elements: [{ type: 'way', id: 7, tags: TAGS }] }));

    const details = await fetchOsmPlaceDetails('osm-tile/18567387531', 'Le Comptoir', 48.86, 2.35);

    expect(details).toMatchObject({ address: '12 Rue X, 75001 Paris' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      decodeURIComponent(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body)),
    ).toContain('node(1856738753)');
    expect(
      decodeURIComponent(String((fetchMock.mock.calls[1] as [string, RequestInit])[1].body)),
    ).toContain('Le Comptoir');
  });

  it('returns null, and remembers it, when OSM has no element of that name there', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { elements: [] }));

    await expect(fetchOsmPlaceDetails('osm-tile/2', 'X', 1, 2)).resolves.toBeNull();
    await expect(fetchOsmPlaceDetails('osm-tile/2', 'X', 1, 2)).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('tries the mirror when the main instance is overloaded or timed out on the server', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(502, {}))
      .mockResolvedValue(
        jsonResponse(200, { elements: [], remark: 'runtime error: Query timed out' }),
      );

    await expect(fetchOsmPlaceDetails('osm-tile/3', 'X', 1, 2)).rejects.toMatchObject({
      kind: 'rate_limited',
    });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([...OVERPASS_API_URLS]);
  });

  it('does not use the maps.mail.ru instance (Russian operator, GDPR transfer risk)', () => {
    const hosts = OVERPASS_API_URLS.map((url) => new URL(url).hostname);

    expect(hosts).toEqual(['overpass-api.de', 'overpass.private.coffee', 'overpass.kumi.systems']);
    expect(hosts).not.toContain('maps.mail.ru');
  });

  it('pauses for a minute when every instance is overloaded, without caching the failure', async () => {
    fetchMock.mockResolvedValue(jsonResponse(429, {}));

    await expect(fetchOsmPlaceDetails('osm-tile/4', 'X', 1, 2)).rejects.toMatchObject({
      kind: 'rate_limited',
    });
    await expect(fetchOsmPlaceDetails('osm-tile/5', 'Y', 1, 2)).rejects.toMatchObject({
      kind: 'rate_limited',
    });
    expect(fetchMock).toHaveBeenCalledTimes(OVERPASS_API_URLS.length);

    clearOsmPlacesCache();
    fetchMock.mockResolvedValue(
      jsonResponse(200, { elements: [{ type: 'node', id: 1, tags: TAGS }] }),
    );
    await expect(fetchOsmPlaceDetails('osm-tile/4', 'X', 1, 2)).resolves.not.toBeNull();
  });

  it('abandons an instance that does not answer in time', async () => {
    jest.useFakeTimers();
    fetchMock
      .mockImplementationOnce(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
          }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { elements: [{ type: 'way', id: 6, tags: TAGS }] }));

    const result = fetchOsmPlaceDetails('osm-tile/6', 'Le Comptoir', 1, 2);
    await jest.advanceTimersByTimeAsync(OVERPASS_CLIENT_TIMEOUT_MS);

    await expect(result).resolves.toMatchObject({ phone: '+33 1 02' });
    jest.useRealTimers();
  });

  it('reports a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(fetchOsmPlaceDetails('osm-tile/7', 'X', 1, 2)).rejects.toMatchObject({
      kind: 'network',
    });
  });
});

describe('tile places', () => {
  it('reads the places sent by the web map frame and skips invalid ones', () => {
    const message = JSON.stringify({
      type: 'TILE_POIS',
      pois: [
        { id: '1', name: 'Chez Paul', kind: 'restaurant', lat: 43.6, lng: 1.44 },
        { id: '2', name: '', kind: 'bar', lat: 43.6, lng: 1.44 },
        { id: '3', name: 'X', kind: 'bar', lat: 'a', lng: 1 },
      ],
    });
    expect(parseLeafletPois(message)).toEqual([
      { id: '1', name: 'Chez Paul', kind: 'restaurant', latitude: 43.6, longitude: 1.44 },
    ]);
    expect(parseLeafletPois(JSON.stringify({ type: 'REGION_CHANGE' }))).toBeNull();
    expect(parseLeafletPois('not json')).toBeNull();
  });

  it('reads a GeoJSON feature returned by native MapLibre', () => {
    expect(
      parseTilePoiFeature({
        id: 42,
        properties: { name: 'Le Pub', class: 'beer', subclass: 'pub' },
        geometry: { type: 'Point', coordinates: [1.44, 43.6] },
      }),
    ).toEqual({ id: '42', name: 'Le Pub', kind: 'pub', latitude: 43.6, longitude: 1.44 });
    expect(
      parseTilePoiFeature({
        properties: { name: 'Sans id', class: 'museum' },
        geometry: { type: 'Point', coordinates: [1.44, 43.6] },
      }),
    ).toMatchObject({ id: 'Sans id@43.60000,1.44000', kind: 'museum' });
    expect(
      parseTilePoiFeature({ properties: {}, geometry: { type: 'Point', coordinates: [1, 2] } }),
    ).toBeNull();
    expect(
      parseTilePoiFeature({
        properties: { name: 'X', class: 'bar' },
        geometry: { type: 'LineString', coordinates: [] },
      }),
    ).toBeNull();
  });

  it('orders the places by importance, without capping them (the cap applies after the category filter)', () => {
    const minor = Array.from({ length: 300 }, (_, index) => ({
      id: String(index + 1),
      name: `Lieu ${index + 1}`,
      kind: 'restaurant',
      latitude: 43.6,
      longitude: 1.44,
      rank: 50,
    }));
    const places = tilePoisToPlaces([
      ...minor,
      { id: 'top', name: 'Incontournable', kind: 'bar', latitude: 43.6, longitude: 1.44, rank: 1 },
    ]);
    expect(places).toHaveLength(301);
    expect(places[0].id).toBe('osm-tile/top');
  });

  it('puts the places around the screen after the visible ones, even more important ones', () => {
    const message = JSON.stringify({
      type: 'TILE_POIS',
      pois: [
        { id: 'near', name: 'Juste à côté', kind: 'bar', lat: 43.6, lng: 1.44, offscreen: true },
      ],
    });
    const [aroundPoi] = parseLeafletPois(message) ?? [];
    expect(aroundPoi).toMatchObject({ id: 'near', isOffscreen: true });

    const places = tilePoisToPlaces([
      { ...aroundPoi, rank: 1 },
      { id: 'seen', name: 'À l’écran', kind: 'bar', latitude: 43.6, longitude: 1.44, rank: 40 },
    ]);
    expect(places.map((place) => place.id)).toEqual(['osm-tile/seen', 'osm-tile/near']);
  });

  it('reads the importance rank of a native feature', () => {
    expect(
      parseTilePoiFeature({
        id: 1,
        properties: { name: 'Le Pub', subclass: 'pub', rank: 3 },
        geometry: { type: 'Point', coordinates: [1.44, 43.6] },
      }),
    ).toMatchObject({ rank: 3 });
  });

  it('keeps the kinds Crazer shows, without duplicates', () => {
    const places = tilePoisToPlaces([
      { id: '1', name: 'Chez Paul', kind: 'restaurant', latitude: 43.6, longitude: 1.44 },
      { id: '1', name: 'Chez Paul', kind: 'restaurant', latitude: 43.6, longitude: 1.44 },
      { id: '2', name: 'Pharmacie', kind: 'pharmacy', latitude: 43.6, longitude: 1.44 },
      { id: '3', name: 'Le Pub', kind: 'pub', latitude: 43.61, longitude: 1.45 },
    ]);
    expect(places.map((place) => [place.id, place.category])).toEqual([
      ['osm-tile/1', 'resto'],
      ['osm-tile/3', 'bar'],
    ]);
    expect(places[0].address).toBe('Adresse non renseignée');
  });
});

describe('merging places', () => {
  const place = (
    id: string,
    title: string,
    latitude: number,
    longitude: number,
    googlePlaceId?: string,
  ): PlaceItem => ({
    id,
    title,
    category: 'resto',
    latitude,
    longitude,
    address: '',
    rating: 0,
    reviewsCount: 0,
    googlePlaceId,
  });

  it('measures distances in meters', () => {
    expect(Math.round(distanceM(place('a', 'a', 48.86, 2.35), place('b', 'b', 48.861, 2.35)))).toBe(
      111,
    );
  });

  it('adds OSM places after the saved ones, without duplicates', () => {
    const saved = [place('uuid-1', 'Le Burger Gourmet', 48.8698, 2.3308)];
    const osm = [
      place('osm-tile/1', 'Le burger gourmet', 48.8699, 2.3309),
      place('osm-tile/2', 'Le Burger Gourmet', 48.88, 2.33),
      place('osm-tile/3', 'Chez Paul', 48.87, 2.331),
    ];
    expect(mergeOsmPlaces(saved, osm).map((item) => item.id)).toEqual([
      'uuid-1',
      'osm-tile/2',
      'osm-tile/3',
    ]);
  });

  it('finds the map place a searched Google place stands for', () => {
    const google = place('google-ChIJ1', 'Brasserie Vieilledent', 43.5873, 1.4475, 'ChIJ1');
    const osm = place('osm-tile/1', 'VIEILLEDENT', 43.5874, 1.4476);
    expect(findSamePlace([osm], google)).toBe(osm);
    expect(
      findSamePlace([place('osm-tile/2', 'Brasserie Vieilledent', 43.6, 1.45)], google),
    ).toBeUndefined();
    expect(
      findSamePlace([place('osm-tile/3', 'Chez Paul', 43.5873, 1.4475)], google),
    ).toBeUndefined();
    expect(
      findSamePlace(
        [place('google-ChIJ2', 'Brasserie Vieilledent', 43.5873, 1.4475, 'ChIJ2')],
        google,
      ),
    ).toBeUndefined();
  });

  it('does not link a Google place through a generic name it shares with another place', () => {
    const google = place('google-ChIJ3', 'Le Bar', 43.6, 1.44, 'ChIJ3');
    expect(
      findSamePlace([place('osm-tile/4', 'Le Bar à Huîtres', 43.6003, 1.44)], google),
    ).toBeUndefined();
    expect(
      findSamePlace(
        [place('osm-tile/5', 'Huîtres Express', 43.6003, 1.44)],
        place('google-ChIJ4', 'Le Bar à Huîtres', 43.6, 1.44, 'ChIJ4'),
      ),
    ).toBeUndefined();
  });

  it('links a Google place to the closest matching map place', () => {
    const google = place('google-ChIJ1', 'Brasserie Vieilledent', 43.5873, 1.4475, 'ChIJ1');
    const far = place('osm-tile/6', 'Vieilledent', 43.588, 1.4475);
    const near = place('osm-tile/7', 'Vieilledent', 43.5874, 1.4475);
    expect(findSamePlace([far, near], google)).toBe(near);
  });
});
