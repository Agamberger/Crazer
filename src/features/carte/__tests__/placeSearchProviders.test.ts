import { tilePlaceIdOfOsmElement } from '../utils/osmElement';
import { getPlaceSearchProvider } from '../services/placeSearch';
import {
  createPhotonProvider,
  DEFAULT_PHOTON_URL,
  parsePhotonResponse,
  parsePhotonSuggestions,
} from '../services/placeSearch/photonProvider';
import { PlaceSearchProvider } from '../services/placeSearch/placeSearchProvider';

const BIAS = { latitude: 43.6, longitude: 1.44 };

const feature = (
  properties: Record<string, unknown>,
  coordinates: unknown = [1.4517, 43.5751],
) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates },
  properties,
});

const VIEILLEDENT = feature({
  osm_type: 'N',
  osm_id: 1856738753,
  osm_key: 'amenity',
  osm_value: 'restaurant',
  name: 'Brasserie Vieilledent',
  housenumber: '30',
  street: 'Avenue Jules Julien',
  postcode: '31400',
  city: 'Toulouse',
  type: 'house',
});

const TOULOUSE = feature(
  {
    osm_type: 'R',
    osm_id: 35738,
    osm_key: 'place',
    osm_value: 'city',
    name: 'Toulouse',
    state: 'Occitanie',
    type: 'city',
  },
  [1.4442, 43.6045],
);

describe('parsePhotonResponse', () => {
  it('turns a restaurant into a place with the id the map tiles give it, and a town into an area', () => {
    const hits = parsePhotonResponse({ features: [VIEILLEDENT, TOULOUSE] });

    expect(hits[0]).toEqual({
      kind: 'place',
      place: expect.objectContaining({
        id: 'osm-tile/18567387531',
        title: 'Brasserie Vieilledent',
        category: 'resto',
        address: '30 Avenue Jules Julien, 31400 Toulouse',
        latitude: 43.5751,
        longitude: 1.4517,
      }),
    });
    expect(hits[1]).toEqual({
      kind: 'area',
      key: 'relation/35738',
      name: 'Toulouse',
      subtitle: 'Occitanie',
      latitude: 43.6045,
      longitude: 1.4442,
    });
  });

  it('keeps an OSM element once (Photon answers once per matching tag)', () => {
    const hits = parsePhotonResponse({
      features: [
        VIEILLEDENT,
        { ...VIEILLEDENT },
        feature({ ...VIEILLEDENT.properties, name: 'Autre' }),
      ],
    });
    expect(hits).toHaveLength(1);
  });

  it('drops what Crazer does not show and malformed features', () => {
    const bank = feature({
      osm_type: 'N',
      osm_id: 5,
      osm_key: 'amenity',
      osm_value: 'bank',
      name: 'Banque',
      type: 'house',
    });
    expect(
      parsePhotonResponse({
        features: [
          bank,
          null,
          feature({ ...VIEILLEDENT.properties, osm_id: -1 }),
          feature({ ...VIEILLEDENT.properties, osm_type: 'X' }),
          feature({ ...VIEILLEDENT.properties, name: '  ' }),
          feature(VIEILLEDENT.properties, [500, 43]),
          feature(VIEILLEDENT.properties, 'nope'),
        ],
      }),
    ).toEqual([]);
  });

  it('shows the address of a street as its subtitle, and the placeholder when a place has none', () => {
    const street = feature({
      osm_type: 'W',
      osm_id: 9,
      osm_key: 'highway',
      osm_value: 'residential',
      name: 'Avenue Jules Julien',
      postcode: '31400',
      city: 'Toulouse',
      type: 'street',
    });
    const bare = feature({
      ...VIEILLEDENT.properties,
      street: undefined,
      housenumber: undefined,
      postcode: undefined,
      city: undefined,
    });
    const [area, place] = parsePhotonResponse({ features: [street, bare] });
    expect(area).toMatchObject({ kind: 'area', subtitle: '31400 Toulouse' });
    expect(place).toMatchObject({ kind: 'place', place: { address: 'Adresse non renseignée' } });
  });

  it('refuses an answer that is not a feature collection', () => {
    expect(() => parsePhotonResponse({ nope: true })).toThrow('[place-search]');
    expect(() => parsePhotonResponse(null)).toThrow('[place-search]');
  });
});

const HOUSE = feature({
  osm_type: 'N',
  osm_id: 42,
  osm_key: 'place',
  osm_value: 'house',
  housenumber: '12',
  street: 'Rue de la Paix',
  postcode: '75002',
  city: 'Paris',
  type: 'house',
});

describe('parsePhotonSuggestions', () => {
  it('keeps a place Crazer shows with its map id, and turns an address into an « all » place', () => {
    const [place, address] = parsePhotonSuggestions({ features: [VIEILLEDENT, HOUSE] });

    expect(place).toEqual({
      key: 'node/1856738753',
      place: expect.objectContaining({
        id: 'osm-tile/18567387531',
        title: 'Brasserie Vieilledent',
        category: 'resto',
      }),
    });
    expect(address).toEqual({
      key: 'node/42',
      place: {
        id: 'address-node/42',
        title: '12 Rue de la Paix',
        category: 'all',
        latitude: 43.5751,
        longitude: 1.4517,
        address: '12 Rue de la Paix, 75002 Paris',
        rating: 0,
        reviewsCount: 0,
      },
    });
  });

  it('suggests towns and streets too, named or not', () => {
    const [town] = parsePhotonSuggestions({ features: [TOULOUSE] });
    expect(town.place).toMatchObject({ id: 'address-relation/35738', title: 'Toulouse' });
    expect(town.place.address).toBe('Adresse non renseignée');
  });

  it('keeps an element once and drops what has no name nor street, no position or no valid id', () => {
    const nameless = feature({ osm_type: 'N', osm_id: 7, osm_key: 'place', osm_value: 'house' });
    expect(
      parsePhotonSuggestions({
        features: [
          HOUSE,
          { ...HOUSE },
          nameless,
          null,
          feature(HOUSE.properties, [500, 43]),
          feature({ ...HOUSE.properties, osm_id: -3 }),
          feature({ ...HOUSE.properties, osm_type: 'X' }),
        ],
      }),
    ).toHaveLength(1);
  });

  it('refuses an answer that is not a feature collection', () => {
    expect(() => parsePhotonSuggestions({ nope: true })).toThrow('[place-search]');
  });

  it('is what the Photon provider suggests, with the same request as a search', async () => {
    const originalFetch = global.fetch;
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({ features: [HOUSE] }),
    });
    global.fetch = fetchMock;
    try {
      const suggestions = await createPhotonProvider('https://photon.example').suggest(
        '12 rue de la paix',
        BIAS,
        new AbortController().signal,
      );
      expect(suggestions).toHaveLength(1);
      const url = new URL((fetchMock.mock.calls[0] as [string])[0]);
      expect(url.searchParams.get('q')).toBe('12 rue de la paix');
      expect(url.searchParams.get('lat')).toBe('43.6');

      global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 });
      await expect(
        createPhotonProvider().suggest('x', BIAS, new AbortController().signal),
      ).rejects.toMatchObject({ name: 'PlaceSearchError' });
    } finally {
      global.fetch = originalFetch;
    }
  });
});

describe('tilePlaceIdOfOsmElement', () => {
  it('encodes an element like the vector tiles do', () => {
    expect(tilePlaceIdOfOsmElement({ type: 'node', id: 1856738753 })).toBe('osm-tile/18567387531');
    expect(tilePlaceIdOfOsmElement({ type: 'way', id: 42 })).toBe('osm-tile/422');
    expect(tilePlaceIdOfOsmElement({ type: 'relation', id: 7 })).toBe('osm-tile/73');
  });
});

/** What every search provider must do, whatever geocoder is behind it. */
const describeProviderContract = (name: string, makeProvider: () => PlaceSearchProvider) => {
  describe(`${name} honours the PlaceSearchProvider contract`, () => {
    const originalFetch = global.fetch;
    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('has an id and answers hits without duplicates', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({ features: [VIEILLEDENT, VIEILLEDENT, TOULOUSE] }),
      });
      const provider = makeProvider();
      const hits = await provider.search('vieilledent', BIAS, new AbortController().signal);
      expect(provider.id).toEqual(expect.any(String));
      expect(hits).toHaveLength(2);
    });

    it('turns a refusal or a network failure into a PlaceSearchError', async () => {
      global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 429 });
      await expect(
        makeProvider().search('x', BIAS, new AbortController().signal),
      ).rejects.toMatchObject({ name: 'PlaceSearchError' });

      global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
      await expect(
        makeProvider().search('x', BIAS, new AbortController().signal),
      ).rejects.toMatchObject({ name: 'PlaceSearchError' });
    });

    it('stops when the caller aborts', async () => {
      const controller = new AbortController();
      global.fetch = jest.fn().mockImplementation(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
          }),
      );
      const pending = makeProvider().search('x', BIAS, controller.signal);
      controller.abort();
      await expect(pending).rejects.toThrow('aborted');
    });
  });
};

describeProviderContract('Photon', () => createPhotonProvider());

describe('Photon request and provider choice', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('asks in French, biased on the map centre, with a limit', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, json: jest.fn().mockResolvedValue({ features: [] }) });
    global.fetch = fetchMock;

    await createPhotonProvider('https://photon.example/').search(
      'brasserie vieilledent',
      BIAS,
      new AbortController().signal,
    );

    const url = new URL((fetchMock.mock.calls[0] as [string])[0]);
    expect(url.origin + url.pathname).toBe('https://photon.example/api/');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: 'brasserie vieilledent',
      lat: '43.6',
      lon: '1.44',
      lang: 'fr',
      limit: '10',
    });
  });

  it('sends the map centre rounded to 2 decimals (about 1 km), never the exact position', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, json: jest.fn().mockResolvedValue({ features: [] }) });
    global.fetch = fetchMock;

    await createPhotonProvider('https://photon.example').search(
      'brasserie',
      { latitude: 43.604652, longitude: 1.444209 },
      new AbortController().signal,
    );

    const url = new URL((fetchMock.mock.calls[0] as [string])[0]);
    expect(url.searchParams.get('lat')).toBe('43.6');
    expect(url.searchParams.get('lon')).toBe('1.44');
    expect(url.search).not.toContain('604652');
    expect(url.search).not.toContain('444209');
  });

  it('picks Photon by default, with the public or the configured instance, and for an unknown name', () => {
    expect(getPlaceSearchProvider({}).id).toBe('photon');
    expect(getPlaceSearchProvider({ EXPO_PUBLIC_PLACE_SEARCH_PROVIDER: 'unknown' }).id).toBe(
      'photon',
    );
    expect(DEFAULT_PHOTON_URL).toBe('https://photon.komoot.io');
  });

  it('searches the configured Photon instance', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, json: jest.fn().mockResolvedValue({ features: [] }) });
    global.fetch = fetchMock;
    await getPlaceSearchProvider({ EXPO_PUBLIC_PHOTON_URL: 'https://my-photon.test' }).search(
      'x',
      BIAS,
      new AbortController().signal,
    );
    expect((fetchMock.mock.calls[0] as [string])[0]).toMatch(/^https:\/\/my-photon\.test\/api\/\?/);
  });
});
