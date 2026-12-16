import React from 'react';
import { isInsideModal } from '@/shared/testing/isInsideModal';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { PlaceDetailsSheet, PlaceDetailsSheetProps } from '../components/PlaceDetailsSheet';
import { resolveGooglePlaceId } from '../services/googlePlaceMatcher';
import { GooglePlaceDetails, GooglePlacesError } from '../services/googlePlaces';
import { getGooglePlaceDetails } from '../services/googlePlaces/googlePlacesRepository';
import { useMapStore } from '../store/useMapStore';
import { PlaceItem } from '../types/carte';

jest.mock('../services/googlePlaceMatcher', () => ({ resolveGooglePlaceId: jest.fn() }));
jest.mock('../services/googlePlaces/googlePlacesRepository');

/** Lets the Google lookup of the sheet finish. */
const flushLookups = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

const resolveGoogleId = resolveGooglePlaceId as jest.Mock;
const loadGoogleDetails = getGooglePlaceDetails as jest.Mock;

const googleDetails: GooglePlaceDetails = {
  tier: 'details',
  placeId: 'ChIJgoogleplace1',
  name: 'Bar Le Centenaire',
  address: '10 Rue de test (Google), Paris',
  latitude: 48.85,
  longitude: 2.35,
  types: ['bar'],
  googleMapsUri: 'https://maps.google.com/?cid=9',
  rating: 4.2,
  userRatingCount: 50,
  weekdayHours: ['lundi: 18:00 – 02:00'],
  isOpenNow: true,
  photos: [{ name: 'places/x/photos/A', authorAttributions: [{ displayName: 'Jo' }] }],
};

const place: PlaceItem = {
  id: 'osm-node/1',
  title: 'Bar Le Centenaire',
  category: 'bar',
  latitude: 48.85,
  longitude: 2.35,
  address: '10 Rue de test, 75000 Paris',
  rating: 4.7,
  reviewsCount: 88,
  description: 'Un super bar de test pour les sorties.',
  priceRange: '€€',
  phone: '0123456789',
  website: 'https://example.com',
  isOpenNow: true,
};

const renderSheet = (overrides: Partial<PlaceDetailsSheetProps> = {}) => {
  const props: PlaceDetailsSheetProps = {
    place,
    onClose: jest.fn(),
    onAddToOuting: jest.fn(),
    onGetDirections: jest.fn(),
    isTargetMode: false,
    ...overrides,
  };
  render(<PlaceDetailsSheet {...props} />);
  return props;
};

describe('PlaceDetailsSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY = 'test_key';
    resolveGoogleId.mockResolvedValue(null);
    useMapStore.setState({ savedWaypoints: [] });
  });

  it('shows every detail of a Crazer / OSM place full screen', () => {
    renderSheet();

    expect(screen.getByTestId('place-sheet')).toBeTruthy();
    expect(screen.getByText('Fiche du lieu')).toBeTruthy();
    expect(screen.getByText('Bar Le Centenaire')).toBeTruthy();
    expect(screen.getByText('📍 10 Rue de test, 75000 Paris')).toBeTruthy();
    expect(screen.getByText('Bar & Lounge')).toBeTruthy();
    expect(screen.getByText('€€')).toBeTruthy();
    expect(screen.getByText('🟢 Ouvert')).toBeTruthy();
    expect(screen.getByTestId('place-sheet-rating')).toBeTruthy();
    expect(screen.getByText('Un super bar de test pour les sorties.')).toBeTruthy();
    expect(screen.getByTestId('contact-buttons-row')).toBeTruthy();
    expect(screen.getByText('📞 0123456789')).toBeTruthy();
  });

  it('hides the rating and a description that repeats the address', () => {
    renderSheet({
      place: { ...place, rating: 0, reviewsCount: 0, description: place.address },
    });

    expect(screen.queryByTestId('place-sheet-rating')).toBeNull();
    expect(screen.getAllByText(/10 Rue de test/)).toHaveLength(1);
  });

  it('gives the place to the actions', () => {
    const props = renderSheet();

    fireEvent.press(screen.getByText('🗺️ Itinéraire'));
    fireEvent.press(screen.getByText('+ Ajouter à une sortie'));
    expect(props.onGetDirections).toHaveBeenCalledWith(place);
    expect(props.onAddToOuting).toHaveBeenCalledWith(place);
  });

  it('labels the add button for a target outing', () => {
    renderSheet({ isTargetMode: true });
    expect(screen.getByText('+ Ajouter à la sortie')).toBeTruthy();
  });

  it('saves and unsaves the place', () => {
    renderSheet();

    fireEvent.press(screen.getByTestId('bookmark-button'));
    expect(useMapStore.getState().savedWaypoints.map((item) => item.id)).toEqual([place.id]);
    expect(screen.getByLabelText('Retirer des enregistrés')).toBeTruthy();
  });

  it('goes back to the map', () => {
    const props = renderSheet();
    fireEvent.press(screen.getByLabelText('Revenir à la carte'));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('is drawn in the map screen, not in a modal, so the tab bar stays visible', () => {
    renderSheet();
    expect(isInsideModal(screen.getByTestId('place-sheet'))).toBe(false);
    expect(screen.getByLabelText('Revenir à la carte')).toBeTruthy();
  });

  it('is hidden without a place', () => {
    renderSheet({ place: null });
    expect(screen.queryByText('Bar Le Centenaire')).toBeNull();
  });

  it('shows the OpenStreetMap facts, social links and credit of a tile place', () => {
    renderSheet({
      place: {
        ...place,
        id: 'osm-tile/18567387531',
        phone: undefined,
        website: undefined,
        osmDetails: {
          address: '30 Avenue Jules Julien, Toulouse',
          openingHours: ['Sa 16:00-22:00'],
          socialLinks: [{ network: 'instagram', url: 'https://www.instagram.com/x/' }],
          cuisines: [],
          products: ['beer', 'sodas'],
          features: ['outdoor_seating', 'microbrewery'],
        },
      },
    });

    expect(screen.getByLabelText('Ouvrir la page Instagram du lieu')).toBeTruthy();
    expect(screen.getByText('🛍️ Produits : bière, sodas')).toBeTruthy();
    expect(screen.getByText('Terrasse')).toBeTruthy();
    expect(screen.getByText('Microbrasserie')).toBeTruthy();
    expect(screen.getByText('Données © OpenStreetMap contributors · via Overpass')).toBeTruthy();
  });

  it('gives no OpenStreetMap credit to a Crazer place', () => {
    renderSheet({ place: { ...place, id: 'b1111111-1111-1111-1111-111111111111' } });

    expect(screen.queryByTestId('osm-attribution')).toBeNull();
    expect(screen.queryByTestId('osm-place-facts')).toBeNull();
  });

  describe('Google data', () => {
    const osmPlace: PlaceItem = {
      ...place,
      id: 'osm-tile/18567387531',
      address: '30 Avenue Jules Julien, Toulouse',
      rating: 0,
      reviewsCount: 0,
      phone: undefined,
      website: undefined,
      description: undefined,
      isOpenNow: undefined,
      osmDetails: { socialLinks: [], cuisines: [], products: [], features: ['outdoor_seating'] },
    };

    it('shows the OSM data at once, then completes it with Google and credits every source', async () => {
      resolveGoogleId.mockResolvedValue('ChIJgoogleplace1');
      loadGoogleDetails.mockResolvedValue(googleDetails);
      renderSheet({ place: osmPlace });

      expect(screen.getByText('📍 30 Avenue Jules Julien, Toulouse')).toBeTruthy();
      expect(screen.getByTestId('place-google-loading')).toBeTruthy();

      expect(await screen.findByText('📍 10 Rue de test (Google), Paris')).toBeTruthy();
      expect(screen.getByTestId('place-sheet-rating')).toBeTruthy();
      expect(screen.getByText('Terrasse')).toBeTruthy();
      expect(screen.getByTestId('place-other-photo-0-credit')).toBeTruthy();
      expect(screen.getByTestId('google-attribution')).toBeTruthy();
      expect(screen.getByTestId('osm-attribution')).toBeTruthy();
      expect(screen.queryByTestId('place-google-loading')).toBeNull();
    });

    it('keeps the OSM place as the one given to the actions (no Google data in it)', async () => {
      resolveGoogleId.mockResolvedValue('ChIJgoogleplace1');
      loadGoogleDetails.mockResolvedValue(googleDetails);
      const props = renderSheet({ place: osmPlace });

      await screen.findByText('📍 10 Rue de test (Google), Paris');
      fireEvent.press(screen.getByText('+ Ajouter à une sortie'));
      expect(props.onAddToOuting).toHaveBeenCalledWith(osmPlace);
    });

    it('shows the OSM data alone, without a Google credit, when Google does not know the place', async () => {
      renderSheet({ place: osmPlace });
      await flushLookups();
      expect(screen.queryByTestId('place-google-loading')).toBeNull();
      expect(screen.queryByTestId('google-attribution')).toBeNull();
      expect(screen.getByTestId('osm-attribution')).toBeTruthy();
    });

    it('credits OpenStreetMap for a place found by search even before its Overpass details load', async () => {
      renderSheet({ place: { ...osmPlace, osmDetails: undefined } });
      await flushLookups();
      expect(screen.getByTestId('osm-attribution')).toBeTruthy();
    });

    it('explains when Google is unavailable, and stays quiet when it is not configured', async () => {
      resolveGoogleId.mockRejectedValue(new GooglePlacesError('quota_exceeded'));
      renderSheet({ place: osmPlace });
      expect(await screen.findByTestId('place-google-error')).toBeTruthy();
      expect(screen.getByText('📍 30 Avenue Jules Julien, Toulouse')).toBeTruthy();
    });

    it('stays quiet without a Google key', async () => {
      resolveGoogleId.mockRejectedValue(new GooglePlacesError('missing_key'));
      renderSheet({ place: osmPlace });
      await flushLookups();
      expect(screen.queryByTestId('place-google-loading')).toBeNull();
      expect(screen.queryByTestId('place-google-error')).toBeNull();
    });
  });
});
