import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PlaceSearchResultsDropdown } from '../components/PlaceSearchResultsDropdown';
import { PlaceSearchHit } from '../types/placeSearch';

const placeHit: PlaceSearchHit = {
  kind: 'place',
  place: {
    id: 'osm-tile/18567387531',
    title: 'Brasserie Vieilledent',
    category: 'resto',
    latitude: 43.5751,
    longitude: 1.4517,
    address: '30 Avenue Jules Julien, 31400 Toulouse',
    rating: 0,
    reviewsCount: 0,
  },
};

const areaHit: PlaceSearchHit = {
  kind: 'area',
  key: 'relation/35738',
  name: 'Toulouse',
  subtitle: 'Occitanie',
  latitude: 43.6045,
  longitude: 1.4442,
};

describe('PlaceSearchResultsDropdown', () => {
  it('renders nothing without results', () => {
    const { toJSON } = render(<PlaceSearchResultsDropdown hits={[]} onSelectHit={jest.fn()} />);
    expect(toJSON()).toBeNull();
  });

  it('lists places with their address and areas with their region, and credits OpenStreetMap', () => {
    const { getByTestId, getByText } = render(
      <PlaceSearchResultsDropdown hits={[placeHit, areaHit]} onSelectHit={jest.fn()} />,
    );

    expect(getByTestId('autocomplete-dropdown')).toBeTruthy();
    expect(getByText('Brasserie Vieilledent')).toBeTruthy();
    expect(getByText('Restaurant · 30 Avenue Jules Julien, 31400 Toulouse')).toBeTruthy();
    expect(getByText('Toulouse')).toBeTruthy();
    expect(getByText('Occitanie')).toBeTruthy();
    expect(getByText('Données © OpenStreetMap contributors · via Photon')).toBeTruthy();
  });

  it('selects a result', () => {
    const onSelectHit = jest.fn();
    const { getByLabelText } = render(
      <PlaceSearchResultsDropdown hits={[placeHit, areaHit]} onSelectHit={onSelectHit} />,
    );

    fireEvent.press(getByLabelText('Sélectionner Toulouse'));
    expect(onSelectHit).toHaveBeenCalledWith(areaHit);
  });

  it('shows the emoji of the category of each place, and a map for an area', () => {
    const bar: PlaceSearchHit = {
      kind: 'place',
      place: { ...placeHit.place, id: 'osm-tile/52', title: 'Le Bar', category: 'bar' },
    };
    const { getByText } = render(
      <PlaceSearchResultsDropdown hits={[placeHit, bar, areaHit]} onSelectHit={jest.fn()} />,
    );

    expect(getByText('🍕')).toBeTruthy();
    expect(getByText('🍸')).toBeTruthy();
    expect(getByText('🗺️')).toBeTruthy();
  });
});
