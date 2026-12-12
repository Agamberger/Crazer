import { OSM_DETAILS_MAX_AGE_MS } from '../constants';
import { readStoredOsmDetails, saveOsmDetails } from '../services/osmDetailsRepository';
import { clearOsmPlacesCache, fetchOsmPlaceDetails } from '../services/osmPlacesService';
import { readOverpassPlace } from '../services/overpassClient';

jest.mock('../services/osmDetailsRepository', () => ({
  readStoredOsmDetails: jest.fn(),
  saveOsmDetails: jest.fn(),
}));

const readStored = readStoredOsmDetails as jest.Mock;
const save = saveOsmDetails as jest.Mock;

const PLACE_ID = 'osm-tile/18567387531';
const ELEMENT = { type: 'node', id: 1856738753 };
const STORED_TAGS = { 'contact:street': 'Avenue Jules Julien', opening_hours: 'Sa 16:00-22:00' };

const overpassAnswer = (tags: Record<string, string>) =>
  ({
    ok: true,
    status: 200,
    json: jest.fn().mockResolvedValue({
      elements: [
        { type: 'node', id: 1856738753, tags },
        { type: 'area', id: 3600035738, tags: { name: 'Toulouse', admin_level: '8' } },
      ],
    }),
  }) as unknown as Response;

const fetchDetails = () => fetchOsmPlaceDetails(PLACE_ID, 'Brasserie Vieilledent', 43.575, 1.4517);

describe('OSM details shared cache', () => {
  const originalFetch = global.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    clearOsmPlacesCache();
    jest.clearAllMocks();
    save.mockResolvedValue(undefined);
    fetchMock = jest.fn();
    global.fetch = fetchMock;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('reads fresh stored details without calling Overpass', async () => {
    readStored.mockResolvedValue({ tags: STORED_TAGS, city: 'Toulouse', fetchedAt: new Date() });

    await expect(fetchDetails()).resolves.toMatchObject({
      address: 'Avenue Jules Julien, Toulouse',
      openingHours: ['Sa 16:00-22:00'],
    });
    expect(readStored).toHaveBeenCalledWith(ELEMENT);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('fetches missing details from Overpass by OSM id and stores the useful tags with the town', async () => {
    readStored.mockResolvedValue(null);
    fetchMock.mockResolvedValue(
      overpassAnswer({ ...STORED_TAGS, 'contact:housenumber': '30', operator: 'EURL' }),
    );

    await expect(fetchDetails()).resolves.toMatchObject({
      address: '30 Avenue Jules Julien, Toulouse',
    });
    const body = decodeURIComponent(
      String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body),
    );
    expect(body).toContain('node(1856738753)');
    expect(save).toHaveBeenCalledWith(
      ELEMENT,
      expect.objectContaining({ operator: 'EURL', 'contact:housenumber': '30' }),
      'Toulouse',
    );
  });

  it('refreshes stale stored details, and shows them when Overpass fails', async () => {
    const staleDate = new Date(Date.now() - OSM_DETAILS_MAX_AGE_MS - 1000);
    readStored.mockResolvedValue({ tags: STORED_TAGS, fetchedAt: staleDate });
    fetchMock.mockResolvedValue({ ok: false, status: 503 } as Response);

    await expect(fetchDetails()).resolves.toMatchObject({ openingHours: ['Sa 16:00-22:00'] });
    expect(fetchMock).toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('falls back on Overpass when the database cannot be read, and survives a refused save', async () => {
    readStored.mockRejectedValue(new Error('offline'));
    save.mockRejectedValue(new Error('refused'));
    fetchMock.mockResolvedValue(overpassAnswer(STORED_TAGS));

    await expect(fetchDetails()).resolves.toMatchObject({ openingHours: ['Sa 16:00-22:00'] });
  });

  it('keeps the details in memory for the session (one database read)', async () => {
    readStored.mockResolvedValue({ tags: STORED_TAGS, fetchedAt: new Date() });

    const first = await fetchDetails();
    await expect(fetchDetails()).resolves.toBe(first);
    expect(readStored).toHaveBeenCalledTimes(1);
  });

  it('looks a tile place without OSM id up by name, without reading the database', async () => {
    fetchMock.mockResolvedValue(overpassAnswer(STORED_TAGS));

    await fetchOsmPlaceDetails('osm-tile/Le Bar@43.6,1.44', 'Le Bar', 43.6, 1.44);
    expect(readStored).not.toHaveBeenCalled();
    const body = decodeURIComponent(
      String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body),
    );
    expect(body).toContain('["name"="Le Bar"]');
    expect(save).toHaveBeenCalledWith(ELEMENT, STORED_TAGS, 'Toulouse');
  });
});

describe('readOverpassPlace', () => {
  it('reads the first element and the town around it', () => {
    expect(
      readOverpassPlace({
        elements: [
          { type: 'area', id: 1, tags: { name: 'Toulouse' } },
          { type: 'way', id: 7, tags: { name: 'Parc', 'addr:street': 'Rue A', bad: 3 } },
          { type: 'node', id: 8, tags: { name: 'Autre' } },
        ],
      }),
    ).toEqual({
      element: { type: 'way', id: 7 },
      tags: { name: 'Parc', 'addr:street': 'Rue A' },
      city: 'Toulouse',
    });
    expect(
      readOverpassPlace({ elements: [{ type: 'area', id: 1, tags: { name: 'X' } }] }),
    ).toBeNull();
    expect(() => readOverpassPlace({})).toThrow('[osm:invalid_response]');
  });
});
