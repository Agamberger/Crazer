import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { OSM_COPYRIGHT_URL, OsmAttribution } from '../components/OsmAttribution';
import { OsmPlaceFacts } from '../components/OsmPlaceFacts';
import { OsmPlaceDetails } from '../types/osm';
import { formatOsmValues } from '../utils/osmLabels';

const EMPTY: OsmPlaceDetails = { socialLinks: [], cuisines: [], products: [], features: [] };

describe('OsmPlaceFacts', () => {
  it('renders nothing when OSM gives no fact', () => {
    expect(render(<OsmPlaceFacts details={EMPTY} />).toJSON()).toBeNull();
  });

  it('shows the French name, cuisine and a chip per fact', () => {
    render(
      <OsmPlaceFacts
        details={{
          ...EMPTY,
          frenchName: 'Vieilledent',
          cuisines: ['pizza', 'steak_house', 'basque'],
          features: ['wheelchair_limited', 'vegan', 'wifi_free', 'organic_only'],
        }}
      />,
    );

    expect(screen.getByText('🇫🇷 Vieilledent')).toBeTruthy();
    expect(screen.getByText('🍽️ Cuisine : pizzas, grillades, basque')).toBeTruthy();
    ['Accès fauteuil partiel', 'Options véganes', 'Wi-Fi gratuit', '100 % bio'].forEach((label) =>
      expect(screen.getByText(label)).toBeTruthy(),
    );
  });
});

describe('formatOsmValues', () => {
  it('translates known values and keeps unknown ones readable', () => {
    expect(formatOsmValues(['Beer', 'craft_cider'])).toBe('bière, craft cider');
  });
});

describe('OsmAttribution', () => {
  afterEach(() => jest.restoreAllMocks());

  it('credits OpenStreetMap contributors via Overpass and links to the copyright page', () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    render(<OsmAttribution />);

    const credit = screen.getByRole('link');
    expect(screen.getByText('Données © OpenStreetMap contributors · via Overpass')).toBeTruthy();
    fireEvent.press(credit);
    expect(Linking.openURL).toHaveBeenCalledWith(OSM_COPYRIGHT_URL);
    expect(OSM_COPYRIGHT_URL).toBe('https://www.openstreetmap.org/copyright');
  });
});
