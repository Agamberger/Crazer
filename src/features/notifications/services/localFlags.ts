import AsyncStorage from '@react-native-async-storage/async-storage';
import { PERMISSION_PROMPTED_KEY } from '../constants';

/** AsyncStorage key set when the user switched push off on this device. */
export const DEVICE_DISABLED_KEY = 'crazer.notifications.deviceDisabled';

async function readFlag(key: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(key)) === '1';
  } catch {
    return false;
  }
}

async function writeFlag(key: string, value: boolean): Promise<void> {
  try {
    if (value) await AsyncStorage.setItem(key, '1');
    else await AsyncStorage.removeItem(key);
  } catch {
    // A flag that cannot be saved only means the user may be asked again.
  }
}

/** Device-local choices that must survive app restarts (they are not tied to an account). */
export const localFlags = {
  wasPermissionPrompted: () => readFlag(PERMISSION_PROMPTED_KEY),
  setPermissionPrompted: (value: boolean) => writeFlag(PERMISSION_PROMPTED_KEY, value),
  isDeviceDisabled: () => readFlag(DEVICE_DISABLED_KEY),
  setDeviceDisabled: (value: boolean) => writeFlag(DEVICE_DISABLED_KEY, value),
};
