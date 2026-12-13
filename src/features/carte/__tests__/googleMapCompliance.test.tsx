import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { GoogleAttribution } from '../components/GoogleAttribution';
import { buildPlannedStepValues } from '../components/PlannedStepForm';
import { PlacePhotoGallery } from '../components/PlacePhotoGallery';
import { PlaceSearchResultsDropdown } from '../components/PlaceSearchResultsDropdown';
import { GOOGLE_PIN_LABEL, toMapPinPlace } from '../utils/mapPins';
import { PlaceItem } from '../types/carte';

const crazerPlace: PlaceItem = {
  id: 'uuid-1',
  title: 'Le Burger Gourmet',
  category: 'resto',
  latitude: 48.86,
  longitude: 2.33,
  address: '15 rue de la Paix',
  rating: 4.2,
  reviewsCount: 10,
  phone: '01 02',
};

const googlePlace: PlaceItem = {
  ...crazerPlace,
  id: 'google-ChIJ1',
  googlePlaceId: 'ChIJ1',
  title: 'Tour Eiffel',
  category: 'culture',
  images: ['https://photo'],
  openingHours: ['lundi: 09:00 – 23:00'],
};

describe('toMapPinPlace', () => {
  it('keeps a Crazer place as is', () => {
    expect(toMapPinPlace(crazerPlace)).toBe(crazerPlace);
  });

  it('reduces a Google place to its location and place ID', () => {
    expect(toMapPinPlace(googlePlace)).toEqual({
      id: 'google-ChIJ1',
      googlePlaceId: 'ChIJ1',
      title: GOOGLE_PIN_LABEL,
      category: 'activite',
      latitude: 48.86,
      longitude: 2.33,
      address: '',
      rating: 0,
      reviewsCount: 0,
    });
  });
});

describe('GoogleAttribution', () => {
  it('opens the place on Google Maps', () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    render(<GoogleAttribution googleMapsUri="https://maps.google.com/?cid=1" />);

    expect(screen.getByText('Google Maps')).toBeTruthy();
    fireEvent.press(screen.getByTestId('google-attribution-link'));
    expect(openURL).toHaveBeenCalledWith('https://maps.google.com/?cid=1');
  });

  it('names both sources discreetly when Crazer data is shown too', () => {
    render(<GoogleAttribution withCrazer />);
    expect(screen.getByText('Google Maps · Crazer')).toBeTruthy();
  });

  it('shows only the credit without a link', () => {
    render(<GoogleAttribution />);
    expect(screen.queryByTestId('google-attribution-link')).toBeNull();
  });
});

describe('PlacePhotoGallery credits', () => {
  it('credits each photo author', () => {
    render(
      <PlacePhotoGallery
        photos={['https://a', 'https://b']}
        credits={['Jo', undefined]}
        placeTitle="X"
        isExpanded
      />,
    );
    expect(screen.getByText('© Jo')).toBeTruthy();
    expect(screen.queryByTestId('place-photo-credit-1')).toBeNull();
  });
});

describe('PlaceSearchResultsDropdown', () => {
  it('credits OpenStreetMap, never Google, under the results', () => {
    render(
      <PlaceSearchResultsDropdown
        hits={[
          {
            kind: 'area',
            key: 'relation/1',
            name: 'Toulouse',
            latitude: 43.6,
            longitude: 1.44,
          },
        ]}
        onSelectHit={jest.fn()}
      />,
    );
    expect(screen.getByTestId('search-osm-attribution')).toBeTruthy();
    expect(screen.queryByTestId('google-attribution')).toBeNull();
  });
});

describe('buildPlannedStepValues', () => {
  const baseDate = new Date('2026-12-01T18:00:00Z');

  it('copies the practical info of a Crazer place into the notes', () => {
    const values = buildPlannedStepValues(baseDate, crazerPlace);
    expect(values.notes).toContain('Adresse : 15 rue de la Paix');
    expect(values.notes).toContain('Tél : 01 02');
  });

  it('copies no OpenStreetMap data (ODbL) into the notes of a step', () => {
    const osmPlace: PlaceItem = {
      ...crazerPlace,
      id: 'osm-tile/18567387531',
      openingHours: ['Mo-Sa 12:00-23:00'],
      website: 'https://chez-paul.example',
      description: 'Une brasserie',
      osmDetails: { socialLinks: [], cuisines: [], products: [], features: [] },
    };
    const savedOsmPlace: PlaceItem = { ...osmPlace, id: 'uuid-1', source: 'osm' };

    [osmPlace, savedOsmPlace].forEach((place) => {
      expect(buildPlannedStepValues(baseDate, place)).toEqual(
        expect.objectContaining({ title: place.title, description: '', notes: '' }),
      );
    });
  });

  it('copies nothing from Google but the editable title', () => {
    const values = buildPlannedStepValues(baseDate, googlePlace);
    expect(values).toEqual(
      expect.objectContaining({ title: 'Tour Eiffel', description: '', notes: '' }),
    );
  });
});
