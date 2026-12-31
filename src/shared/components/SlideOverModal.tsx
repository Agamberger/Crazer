import React from 'react';
import { Animated, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, spacing } from '@/shared/theme';
import { useIsKeyboardVisible } from '@/shared/hooks/useIsKeyboardVisible';
import { useSlideOverAnimation } from '@/shared/hooks/useSlideOverAnimation';
import { KeyboardAvoider } from './KeyboardAvoider';

export interface SlideOverModalProps {
  visible: boolean;
  onClose: () => void;
  /** Title bar, body and footer, already laid out by `AppModal`. */
  children: React.ReactNode;
  testID?: string;
}

/**
 * Full-page modal that slides in from the right and slides back out to the right when it closes
 * (the content stays rendered until the exit animation ends). Used by `AppModal` (`slideOver`).
 * The safe area padding goes through `KeyboardAvoider`, which puts it on an inner view. While the
 * keyboard is open the inset is no longer needed: the keyboard sits against the screen edge.
 */
export const SlideOverModal: React.FC<SlideOverModalProps> = ({
  visible,
  onClose,
  children,
  testID,
}) => {
  const styles = useStyles();

  const insets = useSafeAreaInsets();
  const isKeyboardVisible = useIsKeyboardVisible();
  const { isMounted, translateX } = useSlideOverAnimation(visible);

  return (
    <Modal
      visible={isMounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      testID={testID}
    >
      <Animated.View
        style={[styles.page, { transform: [{ translateX }] }]}
        accessibilityViewIsModal
        testID={testID ? `${testID}-page` : undefined}
      >
        <KeyboardAvoider
          style={[
            styles.content,
            {
              paddingBottom: isKeyboardVisible ? spacing.md : Math.max(insets.bottom, spacing.md),
              paddingTop: insets.top,
            },
          ]}
        >
          {children}
        </KeyboardAvoider>
      </Animated.View>
    </Modal>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  content: {
    paddingHorizontal: spacing.md,
  },
  page: {
    backgroundColor: colors.background,
    flex: 1,
  },
}));
