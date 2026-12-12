import {
  clearOsmPlacesCache,
  fetchOsmPlaceDetails,
  tagsToDetails,
} from '../services/osmPlacesService';
import { osmElementOfTilePlaceId } from '../utils/osmElement';

jest.mock('../services/osmDetailsRepository', () => ({
  readStoredOsmDetails: jest.fn().mockResolvedValue(null),
  saveOsmDetails: jest.fn().mockResolvedValue(undefined),
}));

/** Real OSM tags of the Brasserie Vieilledent, Toulouse (node 1856738753). */
const VIEILLEDENT_TAGS: Record<string, string> = {
  amenity: 'bar',
  brewery: 'Vieilledent',
  check_date: '2025-07-14',
  'contact:facebook': 'https://www.facebook.com/brasserievieilledent',
  'contact:housenumber': '30',
  'contact:instagram': 'https://www.instagram.com/brasserie_vieilledent/',
  'contact:street': 'Avenue Jules Julien',
  craft: 'brewery',
  indoor_seating: 'yes',
  microbrewery: 'yes',
  name: 'Brasserie Vieilledent',
  'name:en': 'Oldtooth Brewery',
  opening_hours: 'Sa 16:00-22:00',
  operator: 'EURL Oldtooth Brewery',
  organic: 'only',
  outdoor_seating: 'yes',
  product: 'beer;sodas',
  'ref:FR:SIRET': '89104045300013',
};

const VIEILLEDENT_TILE_ID = 'osm-tile/18567387531';

const response = (status: number, body: unknown, isJson = true) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: isJson
      ? jest.fn().mockResolvedValue(body)
      : jest.fn().mockRejectedValue(new SyntaxError('Unexpected token <')),
  }) as unknown as Response;

describe('Brasserie Vieilledent sheet shows nothing (reproduction)', () => {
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

  it('reads the address from contact:street / contact:housenumber', () => {
    expect(tagsToDetails(VIEILLEDENT_TAGS).address).toBe('30 Avenue Jules Julien');
  });

  it('keeps the social links, seating, microbrewery and organic facts', () => {
    const details = tagsToDetails(VIEILLEDENT_TAGS);
    expect(details.socialLinks).toEqual([
      { network: 'facebook', url: 'https://www.facebook.com/brasserievieilledent' },
      { network: 'instagram', url: 'https://www.instagram.com/brasserie_vieilledent/' },
    ]);
    expect(details.features).toEqual(
      expect.arrayContaining(['outdoor_seating', 'indoor_seating', 'microbrewery', 'organic_only']),
    );
  });

  it('decodes the OSM element of the tile place id (OpenMapTiles id = osm id × 10 + type)', () => {
    expect(osmElementOfTilePlaceId(VIEILLEDENT_TILE_ID)).toEqual({
      type: 'node',
      id: 1856738753,
    });
  });

  it('moves on to the next instance when one answers 200 with an HTML error page', async () => {
    fetchMock
      .mockResolvedValueOnce(response(502, {}))
      .mockResolvedValueOnce(response(200, null, false))
      .mockResolvedValue(
        response(200, {
          elements: [{ type: 'node', id: 1856738753, tags: VIEILLEDENT_TAGS }],
        }),
      );

    await expect(
      fetchOsmPlaceDetails(VIEILLEDENT_TILE_ID, 'Brasserie Vieilledent', 43.5751397, 1.4517407),
    ).resolves.toMatchObject({ openingHours: ['Sa 16:00-22:00'] });
  });
});
