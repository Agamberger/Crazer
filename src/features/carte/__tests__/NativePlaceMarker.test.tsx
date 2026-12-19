import React from 'react';
import { Animated } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { NATIVE_PIN_SIZE, NativePlaceMarker } from '../components/NativePlaceMarker';
import { CATEGORY_EMOJIS, MARKER_FADE_MS } from '../utils/leafletMap';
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
};

describe('NativePlaceMarker', () => {
  it('places a small pin at the place coordinates with its emoji and its name underneath', () => {
    const { getByTestId, getByText } = render(
      <NativePlaceMarker place={place} isSelected={false} isVisible onSelect={jest.fn()} />,
    );

    const marker = getByTestId('maplibre-marker-view');
    expect(marker.props.coordinate).toEqual([2.34, 48.86]);
    expect(marker.props.anchor).toBe('top');
    expect(marker.props.offset).toEqual([0, -NATIVE_PIN_SIZE / 2]);
    expect(getByText(CATEGORY_EMOJIS.bar)).toBeTruthy();
    expect(getByText('Le Bar')).toBeTruthy();
  });

  it('writes no name for a Google place (EEA terms)', () => {
    const { queryByTestId } = render(
      <NativePlaceMarker
        place={{ ...place, title: 'Lieu Google', googlePlaceId: 'ChIJ1' }}
        isSelected
        isVisible
        onSelect={jest.fn()}
      />,
    );

    expect(queryByTestId('native-place-marker-name-p1')).toBeNull();
  });

  it('calls onSelect with the place when pressed', () => {
    const onSelect = jest.fn();
    const { getByLabelText } = render(
      <NativePlaceMarker place={place} isSelected={false} isVisible onSelect={onSelect} />,
    );

    fireEvent.press(getByLabelText('Sélectionner Le Bar'));
    expect(onSelect).toHaveBeenCalledWith(place);
  });

  it('fades a hidden pin out and makes it unpressable', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const onSelect = jest.fn();
    const { getByTestId, rerender } = render(
      <NativePlaceMarker place={place} isSelected={false} isVisible onSelect={onSelect} />,
    );
    expect(timing).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ toValue: 1, duration: MARKER_FADE_MS }),
    );

    rerender(
      <NativePlaceMarker place={place} isSelected={false} isVisible={false} onSelect={onSelect} />,
    );

    expect(timing).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ toValue: 0, duration: MARKER_FADE_MS }),
    );
    const marker = getByTestId('native-place-marker-p1', { includeHiddenElements: true });
    expect(marker.props.accessibilityElementsHidden).toBe(true);
    fireEvent.press(marker);
    expect(onSelect).not.toHaveBeenCalled();
    timing.mockRestore();
  });

  it('is memoized: a reload bringing the same place must not redraw the pin', () => {
    const REACT_MEMO_TYPE = Symbol.for('react.memo');

    expect((NativePlaceMarker as unknown as { $$typeof: symbol }).$$typeof).toBe(REACT_MEMO_TYPE);
  });
});
