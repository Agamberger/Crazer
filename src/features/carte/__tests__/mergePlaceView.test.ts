import { GooglePlaceDetails } from '../services/googlePlaces';
import { PlaceItem } from '../types/carte';
import { mergePlaceView } from '../utils/mergePlaceView';

jest.mock('../services/googlePlaces/googlePlacesClient', () => ({
  buildPlacePhotoUrl: (name: string) => `https://photo/${name}`,
  getGooglePlacesApiKey: () => 'key',
}));

const osmPlace: PlaceItem = {
  id: 'osm-tile/18567387531',
  title: 'Brasserie Vieilledent',
  category: 'bar',
  latitude: 43.5751,
  longitude: 1.4517,
  address: '30 Avenue Jules Julien, Toulouse',
  rating: 0,
  reviewsCount: 0,
  openingHours: ['Sa 16:00-22:00'],
  website: 'https://osm.example',
  images: ['https://own/1.jpg'],
  osmDetails: { socialLinks: [], cuisines: [], products: [], features: [] },
};

const google: GooglePlaceDetails = {
  tier: 'details',
  placeId: 'ChIJgoogleplace1',
  name: 'Brasserie Vieilledent',
  address: '30 Av. Jules Julien, 31400 Toulouse',
  latitude: 43.5751,
  longitude: 1.4517,
  types: ['bar'],
  googleMapsUri: 'https://maps.google.com/?cid=1',
  rating: 4.6,
  userRatingCount: 120,
  weekdayHours: ['samedi: 16:00 – 23:00'],
  isOpenNow: true,
  phone: '05 61 00 00 00',
  photos: [{ name: 'places/x/photos/p1', authorAttributions: [{ displayName: 'Ana' }] }],
};

describe('mergePlaceView', () => {
  it('shows the OSM / Crazer data alone when Google does not know the place', () => {
    expect(mergePlaceView(osmPlace, null)).toMatchObject({
      address: '30 Avenue Jules Julien, Toulouse',
      website: 'https://osm.example',
      openingHours: ['Sa 16:00-22:00'],
      openingHoursSource: 'osm',
      photos: [{ url: 'https://own/1.jpg' }],
      hasGoogleData: false,
    });
  });

  it('prefers Google for address, contact, hours, rating and photos, and keeps OSM for the rest', () => {
    const view = mergePlaceView(osmPlace, google);
    expect(view).toMatchObject({
      address: '30 Av. Jules Julien, 31400 Toulouse',
      phone: '05 61 00 00 00',
      website: 'https://osm.example',
      rating: 4.6,
      reviewsCount: 120,
      openingHours: ['samedi: 16:00 – 23:00'],
      openingHoursSource: 'google',
      isOpenNow: true,
      googleMapsUri: 'https://maps.google.com/?cid=1',
      hasGoogleData: true,
    });
    expect(view.photos).toEqual([
      { url: 'https://photo/places/x/photos/p1', credit: 'Ana' },
      { url: 'https://own/1.jpg', credit: undefined },
    ]);
  });

  it('falls back on OSM hours and address when Google has none', () => {
    const view = mergePlaceView(osmPlace, {
      ...google,
      address: undefined,
      weekdayHours: undefined,
      rating: undefined,
      userRatingCount: undefined,
    });
    expect(view).toMatchObject({
      address: '30 Avenue Jules Julien, Toulouse',
      openingHours: ['Sa 16:00-22:00'],
      openingHoursSource: 'osm',
      rating: 0,
    });
  });

  it('keeps the placeholder address when nobody knows it', () => {
    expect(mergePlaceView({ ...osmPlace, address: 'Adresse non renseignée' }, null).address).toBe(
      'Adresse non renseignée',
    );
  });

  it('keeps the Crazer community rating and reviews when Google has its own', () => {
    const view = mergePlaceView({ ...osmPlace, rating: 4.7, reviewsCount: 88 }, google);
    expect(view).toMatchObject({ rating: 4.7, reviewsCount: 88 });
  });
});
