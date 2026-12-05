import React from 'react';
import { BackHandler, Modal, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PlaceSheetFrame } from '../components/PlaceSheetFrame';

const renderFrame = (visible: boolean, onClose = jest.fn()) => {
  render(
    <PlaceSheetFrame visible={visible} onClose={onClose} testID="frame">
      <Text>Contenu</Text>
    </PlaceSheetFrame>,
  );
  return onClose;
};

describe('PlaceSheetFrame', () => {
  it('shows its title and content inside the screen, not in a modal, so the tab bar stays visible', () => {
    renderFrame(true);

    expect(screen.getByTestId('frame')).toBeTruthy();
    expect(screen.getByText('Fiche du lieu')).toBeTruthy();
    expect(screen.getByText('Contenu')).toBeTruthy();
    expect(screen.UNSAFE_queryAllByType(Modal)).toHaveLength(0);
  });

  it('renders nothing while hidden', () => {
    renderFrame(false);
    expect(screen.queryByTestId('frame')).toBeNull();
    expect(screen.queryByText('Contenu')).toBeNull();
  });

  it('goes back to the map with its button', () => {
    const onClose = renderFrame(true);
    fireEvent.press(screen.getByLabelText('Revenir à la carte'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('goes back to the map with the Android back button while shown', () => {
    const listeners: (() => boolean | null | undefined)[] = [];
    const remove = jest.fn();
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
      listeners.push(() => handler({} as Parameters<typeof handler>[0]));
      return { remove };
    });

    const onClose = renderFrame(true);
    expect(listeners).toHaveLength(1);
    expect(listeners[0]()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);

    screen.unmount();
    expect(remove).toHaveBeenCalled();
  });
});
