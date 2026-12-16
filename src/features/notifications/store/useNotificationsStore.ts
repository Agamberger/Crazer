import { create } from 'zustand';
import {
  bindSetToSession,
  registerBeforeLogout,
  registerUserScopedStore,
} from '@/shared/store/sessionReset';
import { localFlags } from '../services/localFlags';
import { notificationsService } from '../services/notificationsService';
import {
  getDeviceName,
  getExpoPushToken,
  getPermissionStatus,
  getPushPlatform,
  requestPermission,
} from '../services/pushDeviceService';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NotificationCategory,
  NotificationPreferences,
  PushPermissionStatus,
  PushUnavailableReason,
} from '../types';

interface NotificationsState {
  permission: PushPermissionStatus;
  /** Token registered for this device and the signed-in user (null = not receiving pushes). */
  token: string | null;
  unavailableReason: PushUnavailableReason | null;
  preferences: NotificationPreferences;
  isBusy: boolean;
  error: string | null;

  /** Silent sync at sign-in: re-registers the token, asks for permission once per install. */
  syncRegistration: (userId: string) => Promise<void>;
  /** User switched push on: shows the system prompt if needed, then registers the device. */
  enablePush: () => Promise<void>;
  /** User switched push off: detaches this device (other devices keep receiving). */
  disablePush: () => Promise<void>;
  /** Detaches this device before sign-out; never throws. */
  unregisterDevice: () => Promise<void>;
  loadPreferences: (userId: string) => Promise<void>;
  setPreference: (userId: string, category: NotificationCategory, value: boolean) => Promise<void>;
}

const INITIAL_STATE = {
  permission: 'undetermined' as PushPermissionStatus,
  token: null,
  unavailableReason: null,
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  isBusy: false,
  error: null,
};

export const useNotificationsStore = create<NotificationsState>((set, get) => {
  /** Gets the token and links it to the account. Returns false if this device cannot receive. */
  const registerDevice = async (setLive: typeof set): Promise<boolean> => {
    const platform = getPushPlatform();
    const result = await getExpoPushToken();
    if (!result.ok || !platform) {
      setLive({ token: null, unavailableReason: result.ok ? 'web' : result.reason });
      return false;
    }
    await notificationsService.registerPushToken(result.token, platform, getDeviceName());
    setLive({ token: result.token, unavailableReason: null });
    return true;
  };

  return {
    ...INITIAL_STATE,

    syncRegistration: async (_userId) => {
      const setLive = bindSetToSession(set);
      try {
        const [disabled, prompted] = await Promise.all([
          localFlags.isDeviceDisabled(),
          localFlags.wasPermissionPrompted(),
        ]);
        let permission = await getPermissionStatus();
        setLive({ permission });
        if (disabled) return;

        if (permission === 'undetermined' && !prompted) {
          await localFlags.setPermissionPrompted(true);
          permission = await requestPermission();
          setLive({ permission });
        }
        if (permission === 'granted') await registerDevice(setLive);
      } catch (err: unknown) {
        console.warn('[notifications] Synchronisation impossible', err);
      }
    },

    enablePush: async () => {
      const setLive = bindSetToSession(set);
      setLive({ isBusy: true, error: null });
      try {
        let permission = await getPermissionStatus();
        if (permission === 'undetermined') {
          await localFlags.setPermissionPrompted(true);
          permission = await requestPermission();
        }
        setLive({ permission });
        if (permission !== 'granted') {
          setLive({ isBusy: false, unavailableReason: 'denied' });
          return;
        }
        await localFlags.setDeviceDisabled(false);
        await registerDevice(setLive);
        setLive({ isBusy: false });
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Activation des notifications impossible.';
        setLive({ isBusy: false, error: message });
      }
    },

    disablePush: async () => {
      const setLive = bindSetToSession(set);
      const token = get().token;
      setLive({ isBusy: true, error: null });
      try {
        await localFlags.setDeviceDisabled(true);
        if (token) await notificationsService.unregisterPushToken(token);
        setLive({ token: null, isBusy: false });
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Désactivation des notifications impossible.';
        setLive({ isBusy: false, error: message });
      }
    },

    unregisterDevice: async () => {
      const token = get().token;
      if (!token) return;
      try {
        await notificationsService.unregisterPushToken(token);
      } catch (err: unknown) {
        console.warn('[notifications] Jeton non détaché à la déconnexion', err);
      }
    },

    loadPreferences: async (userId) => {
      const setLive = bindSetToSession(set);
      try {
        const preferences = await notificationsService.fetchPreferences(userId);
        setLive({ preferences });
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Chargement des préférences impossible.';
        setLive({ error: message });
      }
    },

    setPreference: async (userId, category, value) => {
      const setLive = bindSetToSession(set);
      const previous = get().preferences;
      const next = { ...previous, [category]: value };
      setLive({ preferences: next, error: null });
      try {
        await notificationsService.savePreferences(userId, next);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Enregistrement impossible.';
        setLive({ preferences: previous, error: message });
      }
    },
  };
});

registerUserScopedStore(useNotificationsStore);

// The device token can only be deleted while the user is still signed in: detach it first.
registerBeforeLogout(() => useNotificationsStore.getState().unregisterDevice());
