import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { ANDROID_CHANNEL_ID } from '../constants';
import { PushPermissionStatus, PushPlatform, PushTokenResult } from '../types';

/** Whether this runtime can receive remote pushes at all (native device, not the web). */
export function isPushSupported(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

export function getPushPlatform(): PushPlatform | null {
  return Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : null;
}

/** Human-readable device name stored next to the token ("iPhone de Sam"). */
export function getDeviceName(): string | null {
  return Device.deviceName ?? Device.modelName ?? null;
}

function toPermissionStatus(status: Notifications.PermissionStatus): PushPermissionStatus {
  if (status === Notifications.PermissionStatus.GRANTED) return 'granted';
  if (status === Notifications.PermissionStatus.DENIED) return 'denied';
  return 'undetermined';
}

export async function getPermissionStatus(): Promise<PushPermissionStatus> {
  if (!isPushSupported()) return 'denied';
  const { status } = await Notifications.getPermissionsAsync();
  return toPermissionStatus(status);
}

/** Shows the system prompt (iOS: only once; afterwards the user must use the Settings app). */
export async function requestPermission(): Promise<PushPermissionStatus> {
  if (!isPushSupported()) return 'denied';
  const { status } = await Notifications.requestPermissionsAsync();
  return toPermissionStatus(status);
}

/** Foreground behaviour: show the banner and play the sound while the app is open. */
export function configureForegroundHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Crazer',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
  });
}

function getEasProjectId(): string | undefined {
  const fromExtra = Constants.expoConfig?.extra?.eas?.projectId;
  const fromEas = Constants.easConfig?.projectId;
  return typeof fromExtra === 'string' ? fromExtra : fromEas;
}

/**
 * Returns the Expo push token of this device. The permission must already be granted:
 * this function never shows a prompt.
 */
export async function getExpoPushToken(): Promise<PushTokenResult> {
  if (!isPushSupported()) return { ok: false, reason: 'web' };
  if (!Device.isDevice) return { ok: false, reason: 'simulator' };

  try {
    if ((await getPermissionStatus()) !== 'granted') return { ok: false, reason: 'denied' };
    await ensureAndroidChannel();
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId: getEasProjectId() });
    return { ok: true, token: data };
  } catch (err: unknown) {
    console.warn('[notifications] Impossible d’obtenir le jeton push', err);
    return { ok: false, reason: 'error' };
  }
}
