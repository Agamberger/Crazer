import React from 'react';
import {
  DeviceEventEmitter,
  KeyboardAvoidingView,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import { act, render, within } from '@testing-library/react-native';
import { spacing } from '@/shared/theme';
import { AppModal, AppModalVariant } from '../AppModal';

/** Bottom inset of the safe area mock (`jest.setup.js`): an iPhone home indicator. */
const BOTTOM_INSET = 34;

const paddingBottomOf = (style: StyleProp<ViewStyle>): ViewStyle['paddingBottom'] =>
  StyleSheet.flatten(style)?.paddingBottom;

const emitKeyboardEvent = (event: string): void => {
  act(() => {
    DeviceEventEmitter.emit(event, {});
  });
};

/**
 * On iOS, `KeyboardAvoidingView` (`behavior="padding"`) replaces its own `paddingBottom` with the
 * keyboard height: the safe area padding must sit on a view inside it, or the footer buttons
 * touch the bottom edge of the phone. With the keyboard open, the keyboard height already lifts
 * the footer, so only the normal margin is kept.
 */
describe.each<AppModalVariant>(['slideOver', 'fullScreen'])(
  'AppModal %s — bottom safe area on iOS',
  (variant) => {
    let platform: ReturnType<typeof jest.replaceProperty>;

    beforeEach(() => {
      platform = jest.replaceProperty(Platform, 'OS', 'ios');
    });

    afterEach(() => {
      platform.restore();
    });

    const renderModal = () =>
      render(
        <AppModal
          visible
          onClose={jest.fn()}
          title="Quand ?"
          variant={variant}
          footer={<Text>Enregistrer</Text>}
        >
          <Text>Contenu</Text>
        </AppModal>,
      );

    /** The views inside the keyboard avoiding view that wrap the footer, with their bottom padding. */
    const footerWrappersPadding = (keyboardView: ReturnType<typeof renderModal>['root']) =>
      keyboardView
        .findAll(
          (node) =>
            typeof node.type === 'string' && within(node).queryByText('Enregistrer') !== null,
        )
        .map((node) => paddingBottomOf(node.props.style))
        .filter((padding) => padding !== undefined);

    it('does not put the safe area padding on the KeyboardAvoidingView, which overrides it', () => {
      const { UNSAFE_getAllByType } = renderModal();

      UNSAFE_getAllByType(KeyboardAvoidingView).forEach((view) => {
        expect(paddingBottomOf(view.props.style)).toBeUndefined();
      });
    });

    it('draws the keyboard avoiding view without bottom space, and keeps the inset inside it', () => {
      const { UNSAFE_getByType } = renderModal();
      const keyboardView = UNSAFE_getByType(KeyboardAvoidingView);

      const [renderedKeyboardView] = keyboardView.findAll((node) => typeof node.type === 'string');

      // What the platform really renders: its own padding is the (closed) keyboard height.
      expect(paddingBottomOf(renderedKeyboardView.props.style)).toBe(0);
      expect(footerWrappersPadding(keyboardView)).toContain(BOTTOM_INSET);
    });

    it('keeps only the normal margin under the footer while the keyboard is open', () => {
      const { UNSAFE_getByType } = renderModal();

      emitKeyboardEvent('keyboardWillShow');
      const openPadding = footerWrappersPadding(UNSAFE_getByType(KeyboardAvoidingView));

      expect(openPadding).toContain(spacing.md);
      expect(openPadding).not.toContain(BOTTOM_INSET);

      emitKeyboardEvent('keyboardWillHide');
      expect(footerWrappersPadding(UNSAFE_getByType(KeyboardAvoidingView))).toContain(BOTTOM_INSET);
    });
  },
);
