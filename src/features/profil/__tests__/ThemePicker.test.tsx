import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { useThemeStore } from '@/shared/theme';
import { AppearanceSection } from '../components/AppearanceSection';
import { ThemePicker } from '../components/ThemePicker';

describe('ThemePicker', () => {
  it('shows every theme with its French name', () => {
    const { getByText, getAllByRole } = render(
      <ThemePicker value="night" onChange={jest.fn()} testID="picker" />,
    );
    ['Nuit', 'Soleil', 'Menthe', 'Bonbon'].forEach((label) =>
      expect(getByText(label)).toBeTruthy(),
    );
    expect(getAllByRole('radio')).toHaveLength(4);
  });

  it('marks only the current theme as checked', () => {
    const { getByTestId } = render(
      <ThemePicker value="mint" onChange={jest.fn()} testID="picker" />,
    );
    expect(getByTestId('picker-mint').props.accessibilityState).toEqual({ checked: true });
    expect(getByTestId('picker-night').props.accessibilityState).toEqual({ checked: false });
  });

  it('reports the theme the user taps', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <ThemePicker value="night" onChange={onChange} testID="picker" />,
    );
    fireEvent.press(getByLabelText('Thème Bonbon'));
    expect(onChange).toHaveBeenCalledWith('candy');
  });

  it('draws each swatch in its own theme colors', () => {
    const { getByText } = render(<ThemePicker value="night" onChange={jest.fn()} />);
    expect(getByText('Soleil')).toHaveStyle({ color: '#2A1D0A' });
  });
});

describe('AppearanceSection', () => {
  beforeEach(() => useThemeStore.setState({ themeName: 'night' }));

  it('switches the app theme from the profile', () => {
    const { getByText, getByTestId } = render(<AppearanceSection />);
    expect(getByText("Couleurs de l'app")).toBeTruthy();

    fireEvent.press(getByTestId('appearance-picker-sun'));

    expect(useThemeStore.getState().themeName).toBe('sun');
    expect(getByTestId('appearance-picker-sun').props.accessibilityState).toEqual({
      checked: true,
    });
  });
});
