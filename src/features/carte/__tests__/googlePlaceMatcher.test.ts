import { PlaceItem } from '../types/carte';
import { readGoogleLink, saveGoogleLink } from '../services/googleLinkRepository';
import {
  clearGooglePlaceMatcherCache,
  isSamePlaceAsGoogle,
  linkRefOf,
  MATCHED_LINK_MAX_AGE_MS,
  NO_MATCH_MAX_AGE_MS,
  resolveGooglePlaceId,
} from '../services/googlePlaceMatcher';
import {
  getGooglePlaceDetails,
  GooglePlaceDetails,
  GooglePlacesError,
} from '../services/googlePlaces';
import { requestTextSearchIds } from '../services/googlePlaces/googlePlacesClient';

jest.mock('../services/googleLinkRepository', () => ({
  readGoogleLink: jest.fn(),
  saveGoogleLink: jest.fn(),
}));
jest.mock('../services/googlePlaces/googlePlacesClient', () => ({
  requestTextSearchIds: jest.fn(),
}));
jest.mock('../services/googlePlaces', () => ({
  ...jest.requireActual('../services/googlePlaces/googlePlacesError'),
  getGooglePlaceDetails: jest.fn(),
}));

const readLink = readGoogleLink as jest.Mock;
const saveLink = saveGoogleLink as jest.Mock;
const textSearch = requestTextSearchIds as jest.Mock;
const details = getGooglePlaceDetails as jest.Mock;

const PLACE: PlaceItem = {
  id: 'osm-tile/18567387531',
  title: 'Brasserie Vieilledent',
  category: 'bar',
  latitude: 43.5751397,
  longitude: 1.4517407,
  address: 'Adresse non renseignée',
  rating: 0,
  reviewsCount: 0,
};

const googleDetails = (overrides: Partial<GooglePlaceDetails> = {}): GooglePlaceDetails => ({
  tier: 'details',
  placeId: 'ChIJgoogleplace1',
  name: 'Brasserie Vieilledent',
  latitude: 43.5752,
  longitude: 1.4518,
  types: [],
  photos: [],
  ...overrides,
});

const ageMs = (ms: number) => new Date(Date.now() - ms);

describe('linkRefOf', () => {
  it('references an OSM tile place by its element and a saved place by its id', () => {
    expect(linkRefOf(PLACE)).toEqual({ source: 'osm', ref: 'node/1856738753' });
    const uuid = 'b1111111-1111-1111-1111-111111111111';
    expect(linkRefOf({ ...PLACE, id: uuid })).toEqual({ source: 'crazer', ref: uuid });
    expect(linkRefOf({ ...PLACE, id: 'osm-tile/Le Bar@43.6,1.4' })).toBeNull();
  });
});

describe('isSamePlaceAsGoogle', () => {
  it('needs the same name within 100 m', () => {
    expect(isSamePlaceAsGoogle(PLACE, googleDetails())).toBe(true);
    expect(isSamePlaceAsGoogle(PLACE, googleDetails({ name: 'Pizza Hut' }))).toBe(false);
    expect(isSamePlaceAsGoogle(PLACE, googleDetails({ latitude: 43.58 }))).toBe(false);
    expect(isSamePlaceAsGoogle(PLACE, googleDetails({ latitude: null }))).toBe(false);
  });
});

describe('resolveGooglePlaceId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearGooglePlaceMatcherCache();
    readLink.mockResolvedValue(null);
    saveLink.mockResolvedValue(undefined);
  });

  it('resolves a place once per session', async () => {
    textSearch.mockResolvedValue(['ChIJgoogleplace1']);
    details.mockResolvedValue(googleDetails());
    await resolveGooglePlaceId(PLACE);
    await resolveGooglePlaceId(PLACE);
    expect(textSearch).toHaveBeenCalledTimes(1);
  });

  it('keeps the Google place ID a place already has', async () => {
    await expect(
      resolveGooglePlaceId({ ...PLACE, googlePlaceId: 'ChIJalready1234' }),
    ).resolves.toBe('ChIJalready1234');
    expect(readLink).not.toHaveBeenCalled();
  });

  it('uses a fresh stored link whose details are the same place, without a Google search', async () => {
    readLink.mockResolvedValue({
      status: 'matched',
      googlePlaceId: 'ChIJstored12345',
      checkedAt: new Date(),
    });
    details.mockResolvedValue(googleDetails({ placeId: 'ChIJstored12345' }));
    await expect(resolveGooglePlaceId(PLACE)).resolves.toBe('ChIJstored12345');
    expect(details).toHaveBeenCalledWith('ChIJstored12345');
    expect(textSearch).not.toHaveBeenCalled();
  });

  it('ignores a stored link that is another place and looks the place up again', async () => {
    readLink.mockResolvedValue({
      status: 'matched',
      googlePlaceId: 'ChIJpoisoned123',
      checkedAt: new Date(),
    });
    textSearch.mockResolvedValue(['ChIJgoogleplace1']);
    details.mockImplementation(async (id: string) =>
      id === 'ChIJpoisoned123'
        ? googleDetails({ placeId: id, name: 'Pizzeria Lyon', latitude: 45.7, longitude: 4.8 })
        : googleDetails(),
    );

    await expect(resolveGooglePlaceId(PLACE)).resolves.toBe('ChIJgoogleplace1');
    expect(saveLink).toHaveBeenCalledWith(
      { source: 'osm', ref: 'node/1856738753' },
      'ChIJgoogleplace1',
    );
  });

  it('looks the place up again when the stored Google ID no longer exists', async () => {
    readLink.mockResolvedValue({
      status: 'matched',
      googlePlaceId: 'ChIJdeadlink1234',
      checkedAt: new Date(),
    });
    textSearch.mockResolvedValue(['ChIJgoogleplace1']);
    details.mockImplementation(async (id: string) => {
      if (id === 'ChIJdeadlink1234') throw new GooglePlacesError('not_found');
      return googleDetails();
    });

    await expect(resolveGooglePlaceId(PLACE)).resolves.toBe('ChIJgoogleplace1');
    expect(saveLink).toHaveBeenCalledWith(
      { source: 'osm', ref: 'node/1856738753' },
      'ChIJgoogleplace1',
    );
  });

  it('shares one lookup between simultaneous calls for the same place', async () => {
    textSearch.mockResolvedValue(['ChIJgoogleplace1']);
    details.mockResolvedValue(googleDetails());

    const [first, second] = await Promise.all([
      resolveGooglePlaceId(PLACE),
      resolveGooglePlaceId(PLACE),
    ]);

    expect(first).toBe('ChIJgoogleplace1');
    expect(second).toBe('ChIJgoogleplace1');
    expect(textSearch).toHaveBeenCalledTimes(1);
    expect(details).toHaveBeenCalledTimes(1);
  });

  it('answers null from a recent no_match, and looks again once it is old', async () => {
    readLink.mockResolvedValue({ status: 'no_match', checkedAt: new Date() });
    await expect(resolveGooglePlaceId(PLACE)).resolves.toBeNull();
    expect(textSearch).not.toHaveBeenCalled();

    clearGooglePlaceMatcherCache();
    readLink.mockResolvedValue({
      status: 'no_match',
      checkedAt: ageMs(NO_MATCH_MAX_AGE_MS + 1000),
    });
    textSearch.mockResolvedValue([]);
    await expect(resolveGooglePlaceId(PLACE)).resolves.toBeNull();
    expect(textSearch).toHaveBeenCalledTimes(1);
  });

  it('looks a matched link up again after 12 months', async () => {
    readLink.mockResolvedValue({
      status: 'matched',
      googlePlaceId: 'ChIJoldlink1234',
      checkedAt: ageMs(MATCHED_LINK_MAX_AGE_MS + 1000),
    });
    textSearch.mockResolvedValue(['ChIJgoogleplace1']);
    details.mockResolvedValue(googleDetails());
    await expect(resolveGooglePlaceId(PLACE)).resolves.toBe('ChIJgoogleplace1');
  });

  it('searches Google by name, checks the candidate and stores only its place ID', async () => {
    textSearch.mockResolvedValue(['ChIJgoogleplace1']);
    details.mockResolvedValue(googleDetails());

    await expect(resolveGooglePlaceId(PLACE)).resolves.toBe('ChIJgoogleplace1');
    expect(textSearch).toHaveBeenCalledWith('Brasserie Vieilledent', 43.5751397, 1.4517407);
    expect(saveLink).toHaveBeenCalledWith(
      { source: 'osm', ref: 'node/1856738753' },
      'ChIJgoogleplace1',
    );
  });

  it('checks only the first candidate: one Place Details call per lookup', async () => {
    textSearch.mockResolvedValue(['ChIJwrongplace1', 'ChIJgoogleplace1']);
    details.mockResolvedValue(googleDetails({ name: 'Autre bar' }));

    await expect(resolveGooglePlaceId(PLACE)).resolves.toBeNull();
    expect(details).toHaveBeenCalledTimes(1);
    expect(details).toHaveBeenCalledWith('ChIJwrongplace1');
  });

  it('stores no_match when no candidate is the place', async () => {
    textSearch.mockResolvedValue(['ChIJwrongplace1']);
    details.mockResolvedValue(googleDetails({ name: 'Autre bar' }));
    await expect(resolveGooglePlaceId(PLACE)).resolves.toBeNull();
    expect(saveLink).toHaveBeenCalledWith({ source: 'osm', ref: 'node/1856738753' }, null);
  });

  it('stores nothing and rethrows when Google cannot be reached', async () => {
    textSearch.mockRejectedValue(new GooglePlacesError('quota_exceeded'));
    await expect(resolveGooglePlaceId(PLACE)).rejects.toMatchObject({ kind: 'quota_exceeded' });
    expect(saveLink).not.toHaveBeenCalled();
  });

  it('treats a candidate Google no longer knows as no match, and survives a database failure', async () => {
    readLink.mockRejectedValue(new Error('offline'));
    saveLink.mockRejectedValue(new Error('refused'));
    textSearch.mockResolvedValue(['ChIJgone1234567']);
    details.mockRejectedValue(new GooglePlacesError('not_found'));
    await expect(resolveGooglePlaceId(PLACE)).resolves.toBeNull();
  });

  it('does not store a link for a place with no OSM element nor Crazer id', async () => {
    textSearch.mockResolvedValue(['ChIJgoogleplace1']);
    details.mockResolvedValue(googleDetails());
    await expect(resolveGooglePlaceId({ ...PLACE, id: 'osm-tile/Le Bar@1,2' })).resolves.toBe(
      'ChIJgoogleplace1',
    );
    expect(saveLink).not.toHaveBeenCalled();
  });
});
