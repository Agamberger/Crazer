import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { usePlaceHours, usePlacePhotos } from '@/features/place-contributions';
import { PlacePeekCard } from '../components/PlacePeekCard';
import { PlaceItem } from '../types/carte';

const crazerPlace: PlaceItem = {
  id: 'uuid-1',
  title: 'Bar Le Centenaire',
  category: 'bar',
  latitude: 48.85,
  longitude: 2.35,
  address: '10 Rue de test, 75000 Paris',
  rating: 4.7,
  reviewsCount: 88,
  description: 'Un super bar de test.',
  phone: '0123456789',
  isOpenNow: true,
};

const ALWAYS_OPEN = Array.from({ length: 7 }, (_, day) => ({
  day,
  open: '00:00',
  close: '23:59',
}));

jest.mock('../hooks/useSavedPlaceId', () => ({ useSavedPlaceId: () => 'saved-id' }));
jest.mock('@/features/place-contributions', () => ({
  ...jest.requireActual('@/features/place-contributions'),
  usePlacePhotos: jest.fn(),
  usePlaceHours: jest.fn(),
}));

const mockPhotos = usePlacePhotos as jest.Mock;
const mockHours = usePlaceHours as jest.Mock;

beforeEach(() => {
  mockPhotos.mockReturnValue({ photos: [] });
  mockHours.mockReturnValue({ confirmed: null });
});

const renderPeek = (place: PlaceItem) => {
  const onOpen = jest.fn();
  const onClose = jest.fn();
  render(<PlacePeekCard place={place} onOpen={onOpen} onClose={onClose} />);
  return { onOpen, onClose };
};

describe('PlacePeekCard', () => {
  it('shows the title and the short info of a Crazer place, not the full details', () => {
    renderPeek(crazerPlace);

    expect(screen.getByText('Bar Le Centenaire')).toBeTruthy();
    expect(screen.getByText('📍 10 Rue de test, 75000 Paris')).toBeTruthy();
    expect(screen.getByText('Bar & Lounge')).toBeTruthy();
    expect(screen.getByText('🟢 Ouvert')).toBeTruthy();
    expect(screen.getByTestId('place-peek-rating')).toBeTruthy();
    expect(screen.queryByText('Un super bar de test.')).toBeNull();
    expect(screen.queryByTestId('contact-buttons-row')).toBeNull();
  });

  it('hides the rating line when the place has no rating', () => {
    renderPeek({ ...crazerPlace, rating: 0, reviewsCount: 0 });
    expect(screen.queryByTestId('place-peek-rating')).toBeNull();
  });

  it('shows the OSM address and hours of a tile place, with no Google content', () => {
    renderPeek({
      ...crazerPlace,
      id: 'osm-tile/18567387531',
      address: '30 Avenue Jules Julien, Toulouse',
      openingHours: ['Sa 16:00-22:00'],
      isOpenNow: undefined,
      rating: 0,
      osmDetails: { socialLinks: [], cuisines: [], products: [], features: [] },
    });

    expect(screen.getByText('📍 30 Avenue Jules Julien, Toulouse')).toBeTruthy();
    expect(screen.getByTestId('place-peek-hours')).toHaveTextContent(/Sa 16:00-22:00/);
    expect(screen.queryByTestId('google-attribution')).toBeNull();
  });

  it('shows a community photo and the hours confirmed by members', () => {
    mockPhotos.mockReturnValue({ photos: [{ thumbnailUrl: 'https://signed/thumb.jpg' }] });
    mockHours.mockReturnValue({
      confirmed: { periods: ALWAYS_OPEN },
    });
    renderPeek(crazerPlace);

    expect(screen.getByTestId('place-peek-photo').props.source).toEqual({
      uri: 'https://signed/thumb.jpg',
    });
    expect(screen.getByTestId('place-peek-hours')).toHaveTextContent(/Ouvert maintenant/);
  });

  it('cannot have its text selected, so a mouse drag swipes instead of selecting (web)', () => {
    renderPeek(crazerPlace);
    expect(screen.getByTestId('place-peek-card')).toHaveStyle({ userSelect: 'none' });
  });

  it('captures a mouse drag starting on its text (web)', () => {
    renderPeek(crazerPlace);
    const setPointerCapture = jest.fn();
    fireEvent(screen.getByTestId('place-peek-card'), 'pointerDown', {
      currentTarget: { setPointerCapture },
      target: { closest: () => null },
      nativeEvent: { pointerId: 3 },
    });
    expect(setPointerCapture).toHaveBeenCalledWith(3);
  });

  it('grows taller in place while dragged instead of moving: no offset, a growing space', () => {
    renderPeek(crazerPlace);

    expect(screen.getByTestId('place-peek-card')).not.toHaveStyle({
      transform: [{ translateY: 0 }],
    });
    expect(screen.getByTestId('place-peek-grow')).toHaveStyle({ height: 0 });
  });

  it('opens the full sheet from the button, and closes', () => {
    const { onOpen, onClose } = renderPeek(crazerPlace);

    fireEvent.press(screen.getByTestId('place-peek-open'));
    fireEvent.press(screen.getByTestId('place-peek-close'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('has a handle that is a drag area, not a button, so dragging it swipes the card (web)', () => {
    renderPeek(crazerPlace);
    const handle = screen.getByTestId('place-peek-handle');
    expect(handle.props.accessibilityRole).toBeUndefined();
    expect(handle.props.role).toBeUndefined();
    expect(handle.props.onClick).toBeUndefined();
  });
});
