import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/**
 * Android back button, while there is something to go back to inside the screen.
 *
 * @param goBack - goes back inside the screen, or `null` to let the button leave it
 */
export const useHardwareBack = (goBack: (() => void) | null): void => {
  useEffect(() => {
    if (!goBack) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [goBack]);
};
