import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PlaceDetailHeader, PlaceDetailHeaderProps } from '../components/PlaceDetailHeader';
import { PlaceItem } from '../types/carte';

const place: PlaceItem = {
  id: 'p1',
  title: 'Le Bar',
  category: 'bar',
  latitude: 48.86,
  longitude: 2.34,
  address: 'Paris',
  rating: 0,
  reviewsCount: 0,
  priceRange: '€€',
};

const renderHeader = (props: Partial<PlaceDetailHeaderProps> = {}) =>
  render(<PlaceDetailHeader place={place} isSaved={false} onToggleSaved={jest.fn()} {...props} />);

describe('PlaceDetailHeader', () => {
  it('shows the category, the price and no open status when unknown', () => {
    const { getByText, queryByText } = renderHeader();

    expect(getByText('Bar & Lounge')).toBeTruthy();
    expect(getByText('€€')).toBeTruthy();
    expect(queryByText('🟢 Ouvert')).toBeNull();
    expect(queryByText('🔴 Fermé')).toBeNull();
  });

  it('shows the open / closed status', () => {
    expect(
      renderHeader({ place: { ...place, isOpenNow: true } }).getByText('🟢 Ouvert'),
    ).toBeTruthy();
    expect(
      renderHeader({ place: { ...place, isOpenNow: false } }).getByText('🔴 Fermé'),
    ).toBeTruthy();
  });

  it('wires the save button and labels it according to the saved state', () => {
    const onToggleSaved = jest.fn();
    const { getByTestId, getByLabelText } = renderHeader({ onToggleSaved, isSaved: true });

    fireEvent.press(getByTestId('bookmark-button'));
    expect(onToggleSaved).toHaveBeenCalledTimes(1);
    expect(getByLabelText('Retirer des enregistrés')).toBeTruthy();
  });
});
