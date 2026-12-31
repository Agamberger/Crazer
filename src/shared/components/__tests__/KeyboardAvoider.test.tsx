import React from 'react';
import { DeviceEventEmitter, Platform, StyleSheet, Text, ViewStyle } from 'react-native';
import { act, fireEvent, render, RenderAPI } from '@testing-library/react-native';
import { AppModal, AppModalVariant, Screen } from '@/shared/components';

const SCREEN_HEIGHT = 900;
const KEYBOARD_TOP = 570;
const PHONE_MARGIN = 34;
const HIDDEN = { includeHiddenElements: true };

const avoiderOf = (view: RenderAPI) => view.getByTestId('keyboard-avoider', HIDDEN);
const paddingOf = (view: RenderAPI, testID: string): ViewStyle['paddingBottom'] =>
  StyleSheet.flatten<ViewStyle>(view.getByTestId(testID, HIDDEN).props.style)?.paddingBottom;

const layOut = (view: RenderAPI) =>
  act(async () => {
    fireEvent(avoiderOf(view), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: SCREEN_HEIGHT } },
      persist: () => undefined,
    });
  });

const showKeyboard = () =>
  act(async () => {
    DeviceEventEmitter.emit('keyboardDidShow', {
      duration: 0,
      endCoordinates: {
        screenX: 0,
        screenY: KEYBOARD_TOP,
        width: 400,
        height: SCREEN_HEIGHT - KEYBOARD_TOP,
      },
    });
  });

const hideKeyboard = () =>
  act(async () => {
    DeviceEventEmitter.emit('keyboardDidHide', null);
  });

const modal = (variant: AppModalVariant) => (
  <AppModal visible title="Une adresse" variant={variant} onClose={jest.fn()}>
    <Text>Numéro, rue et ville</Text>
  </AppModal>
);

const PAGES: ReadonlyArray<[string, React.ReactElement]> = [
  [
    'a screen',
    <Screen key="screen" avoidKeyboard>
      <Text>Connexion</Text>
    </Screen>,
  ],
  ['a dialog', modal('center')],
  ['a sheet', modal('sheet')],
  ['a full screen modal', modal('fullScreen')],
  ['a slide over page', modal('slideOver')],
];

describe('Keyboard on Android, where the window is never resized', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
  });

  afterEach(() => jest.restoreAllMocks());

  it.each(PAGES)('%s goes above it, then comes back down', async (_, page) => {
    const view = render(page);
    await layOut(view);
    await showKeyboard();
    expect(paddingOf(view, 'keyboard-avoider')).toBe(SCREEN_HEIGHT - KEYBOARD_TOP);
    await hideKeyboard();
    expect(paddingOf(view, 'keyboard-avoider')).toBe(0);
  });

  it.each(['fullScreen', 'slideOver'] as const)(
    'a %s modal keeps the bottom margin of the phone',
    async (variant) => {
      const view = render(modal(variant));
      await layOut(view);
      expect(paddingOf(view, 'keyboard-avoider-content')).toBe(PHONE_MARGIN);
    },
  );
});
