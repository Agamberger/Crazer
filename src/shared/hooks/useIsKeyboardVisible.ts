import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Whether the on-screen keyboard is shown. On iOS it turns true as soon as the keyboard starts
 * to rise (the same moment `KeyboardAvoidingView` reacts); on Android, once it is shown.
 *
 * @returns true while the keyboard is visible
 */
export const useIsKeyboardVisible = (): boolean => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const isIos = Platform.OS === 'ios';
    const showSubscription = Keyboard.addListener(
      isIos ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsVisible(true),
    );
    const hideSubscription = Keyboard.addListener(
      isIos ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setIsVisible(false),
    );
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  return isVisible;
};
