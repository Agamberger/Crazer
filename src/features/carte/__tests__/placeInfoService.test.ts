import { supabase } from '@/shared/lib/supabase';
import { getGooglePlaceDetails, GooglePlaceDetails } from '../services/googlePlaces';
import { fetchOsmPlaceDetails } from '../services/osmPlacesService';
import { placeInfoService } from '../services/placeInfoService';
import { PlaceItem, SavedPlaceRef } from '../types/carte';

jest.mock('@/shared/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
jest.mock('../services/osmPlacesService');
jest.mock('../services/googlePlaces', () => ({
  ...jest.requireActual<object>('../services/googlePlaces'),
  getGooglePlaceDetails: jest.fn(),
}));

const from = supabase.from as jest.Mock;
const googleDetails = jest.mocked(getGooglePlaceDetails);
const osmDetails = jest.mocked(fetchOsmPlaceDetails);

const REF: SavedPlaceRef = { id: 'p1', googlePlaceId: null, latitude: 48.85, longitude: 2.35 };
const ROW = {
  id: 'p1',
  name: 'Le Zinc',
  category: 'bar',
  address: null,
  city: null,
  rating: null,
  reviews_count: null,
  price_range: null,
  images: null,
  tags: null,
  source: 'osm',
  source_id: 'tile/123451',
  description: null,
  opening_hours: null,
  phone: null,
  website: null,
};

/** Answers the read of a place, and remembers how it was filtered. */
const answerPlace = (data: unknown, error: { message: string } | null = null) => {
  const eq = jest.fn();
  const chain = {
    select: () => chain,
    eq: (...filter: unknown[]) => {
      eq(...filter);
      return chain;
    },
    maybeSingle: async () => ({ data, error }),
  };
  from.mockReturnValue(chain);
  return eq;
};

const ITEM: PlaceItem = {
  id: 'p1',
  title: 'Le Zinc',
  category: 'bar',
  latitude: 48.85,
  longitude: 2.35,
  address: '',
  rating: 0,
  reviewsCount: 0,
  source: 'osm',
  osmTileId: 'osm-tile/123451',
};

beforeEach(() => jest.clearAllMocks());

describe('placeInfoService.load', () => {
  it('keeps a place already read from the map or a search', async () => {
    await expect(placeInfoService.load(ITEM)).resolves.toBe(ITEM);
    expect(from).not.toHaveBeenCalled();
  });

  it('reads a saved place, at the position the outing knows', async () => {
    const eq = answerPlace(ROW);
    await expect(placeInfoService.load(REF)).resolves.toMatchObject({
      id: 'p1',
      title: 'Le Zinc',
      category: 'bar',
      latitude: 48.85,
      longitude: 2.35,
      osmTileId: 'osm-tile/123451',
    });
    expect(eq).toHaveBeenCalledWith('is_public', true);
  });

  it('gives nothing for a private address, which is never looked up outside Crazer', async () => {
    answerPlace(null);
    await expect(placeInfoService.load(REF)).resolves.toBeNull();
    expect(googleDetails).not.toHaveBeenCalled();
    expect(osmDetails).not.toHaveBeenCalled();
  });

  it('gives nothing for a private address drawn on the map of an outing', async () => {
    await expect(placeInfoService.load({ ...ITEM, isPrivate: true })).resolves.toBeNull();
  });

  it('reads a Google place live: only its id is saved', async () => {
    const details: GooglePlaceDetails = {
      tier: 'details',
      placeId: 'g1',
      name: 'Chez Google',
      address: '1 rue X',
      latitude: 48,
      longitude: 2,
      types: ['bar'],
      weekdayHours: [],
      photos: [],
    };
    googleDetails.mockResolvedValue(details);
    await expect(
      placeInfoService.load({ id: 'p1', googlePlaceId: 'g1', latitude: null, longitude: null }),
    ).resolves.toMatchObject({ id: 'p1', googlePlaceId: 'g1', title: 'Chez Google' });
    expect(from).not.toHaveBeenCalled();
  });

  it('throws when the place cannot be read', async () => {
    answerPlace(null, { message: 'offline' });
    await expect(placeInfoService.load(REF)).rejects.toThrow('offline');
  });
});

describe('placeInfoService.complete', () => {
  it('adds the OpenStreetMap details', async () => {
    osmDetails.mockResolvedValue({
      address: '2 rue Y',
      phone: '0102030405',
      socialLinks: [],
      cuisines: [],
      products: [],
      features: [],
    });
    await expect(placeInfoService.complete(ITEM)).resolves.toMatchObject({
      address: '2 rue Y',
      phone: '0102030405',
    });
    expect(osmDetails).toHaveBeenCalledWith('osm-tile/123451', 'Le Zinc', 48.85, 2.35);
  });

  it('leaves the place as it is without details, or when they cannot be read', async () => {
    osmDetails.mockResolvedValueOnce(null);
    await expect(placeInfoService.complete(ITEM)).resolves.toBe(ITEM);
    osmDetails.mockRejectedValueOnce(new Error('offline'));
    await expect(placeInfoService.complete(ITEM)).resolves.toBe(ITEM);
  });

  it('asks nothing for a place that does not come from OpenStreetMap', async () => {
    const custom: PlaceItem = { ...ITEM, source: 'custom', osmTileId: undefined };
    await expect(placeInfoService.complete(custom)).resolves.toBe(custom);
    expect(osmDetails).not.toHaveBeenCalled();
  });
});
