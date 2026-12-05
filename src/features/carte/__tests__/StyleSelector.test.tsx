import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSelector } from '../components/StyleSelector';
import { DEFAULT_MAP_STYLE_MODE } from '../constants';
import { useMapStore } from '../store/useMapStore';

describe('StyleSelector', () => {
  beforeEach(() => useMapStore.getState().setMapStyleMode(DEFAULT_MAP_STYLE_MODE));

  test('propose le style du thème et les trois styles OpenFreeMap', () => {
    const { getByText } = render(<StyleSelector />);

    expect(getByText('Thème')).toBeTruthy();
    expect(getByText('Sombre')).toBeTruthy();
    expect(getByText('Coloré')).toBeTruthy();
    expect(getByText('Clair')).toBeTruthy();
  });

  test('change le style de la carte au clic', () => {
    const { getByLabelText } = render(<StyleSelector />);

    fireEvent.press(getByLabelText('Changer le style de carte en mode Clair'));
    expect(useMapStore.getState().mapStyleMode).toBe('positron');

    fireEvent.press(getByLabelText('Changer le style de carte en mode Coloré'));
    expect(useMapStore.getState().mapStyleMode).toBe('liberty');

    fireEvent.press(getByLabelText('Changer le style de carte en mode Thème'));
    expect(useMapStore.getState().mapStyleMode).toBe('theme');
  });

  test('sélectionne le style du thème par défaut', () => {
    const { getByLabelText } = render(<StyleSelector />);

    expect(
      getByLabelText('Changer le style de carte en mode Thème').props.accessibilityState,
    ).toEqual(expect.objectContaining({ selected: true }));
  });
});
