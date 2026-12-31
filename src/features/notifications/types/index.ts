/** System permission state, simplified from `expo-notifications`. */
export type PushPermissionStatus = 'undetermined' | 'granted' | 'denied';

export type PushPlatform = 'ios' | 'android';

/** Notification categories the user can switch off (mirror of `notification_preferences`). */
export interface NotificationPreferences {
  friends: boolean;
  outingInvites: boolean;
  /** Answers, day chosen, programme changed. */
  outingUpdates: boolean;
}

export type NotificationCategory = keyof NotificationPreferences;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  friends: true,
  outingInvites: true,
  outingUpdates: true,
};

/** Why no push token could be obtained on this device. */
export type PushUnavailableReason =
  | 'web' // no remote push in the browser
  | 'simulator' // iOS simulators and Android emulators without Google Play have no token
  | 'denied' // the user refused the permission
  | 'error'; // Expo / APNs / FCM failure (missing credentials, Expo Go, network)

export type PushTokenResult =
  { ok: true; token: string } | { ok: false; reason: PushUnavailableReason };
export * from './notificationCenter';
