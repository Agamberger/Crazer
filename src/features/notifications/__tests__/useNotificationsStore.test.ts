import { act } from '@testing-library/react-native';
import { resetUserScopedStores, runBeforeLogout } from '@/shared/store/sessionReset';
import { localFlags } from '../services/localFlags';
import { notificationsService } from '../services/notificationsService';
import * as device from '../services/pushDeviceService';
import { useNotificationsStore } from '../store/useNotificationsStore';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '../types';

jest.mock('../services/notificationsService', () => ({
  notificationsService: {
    registerPushToken: jest.fn(),
    unregisterPushToken: jest.fn(),
    fetchPreferences: jest.fn(),
    savePreferences: jest.fn(),
  },
}));
jest.mock('../services/localFlags', () => ({
  localFlags: {
    wasPermissionPrompted: jest.fn(),
    setPermissionPrompted: jest.fn(),
    isDeviceDisabled: jest.fn(),
    setDeviceDisabled: jest.fn(),
  },
}));
jest.mock('../services/pushDeviceService', () => ({
  getPermissionStatus: jest.fn(),
  requestPermission: jest.fn(),
  getExpoPushToken: jest.fn(),
  getPushPlatform: jest.fn(),
  getDeviceName: jest.fn(),
}));

const flags = localFlags as jest.Mocked<typeof localFlags>;
const service = notificationsService as jest.Mocked<typeof notificationsService>;
const dev = device as jest.Mocked<typeof device>;
const TOKEN = 'ExponentPushToken[abc]';

describe('useNotificationsStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useNotificationsStore.setState(useNotificationsStore.getInitialState(), true);
    service.registerPushToken.mockResolvedValue(undefined);
    service.unregisterPushToken.mockResolvedValue(undefined);
    service.savePreferences.mockResolvedValue(undefined);
    flags.wasPermissionPrompted.mockResolvedValue(false);
    flags.isDeviceDisabled.mockResolvedValue(false);
    dev.getPermissionStatus.mockResolvedValue('granted');
    dev.getPushPlatform.mockReturnValue('ios');
    dev.getDeviceName.mockReturnValue('iPhone de Sam');
    dev.getExpoPushToken.mockResolvedValue({ ok: true, token: TOKEN });
  });

  describe('syncRegistration', () => {
    it('registers the device silently when the permission is already granted', async () => {
      await act(() => useNotificationsStore.getState().syncRegistration('user-1'));

      expect(dev.requestPermission).not.toHaveBeenCalled();
      expect(service.registerPushToken).toHaveBeenCalledWith(TOKEN, 'ios', 'iPhone de Sam');
      expect(useNotificationsStore.getState().token).toBe(TOKEN);
      expect(useNotificationsStore.getState().permission).toBe('granted');
    });

    it('asks for the permission once per install, then registers', async () => {
      dev.getPermissionStatus.mockResolvedValue('undetermined');
      dev.requestPermission.mockResolvedValue('granted');

      await act(() => useNotificationsStore.getState().syncRegistration('user-1'));

      expect(flags.setPermissionPrompted).toHaveBeenCalledWith(true);
      expect(dev.requestPermission).toHaveBeenCalledTimes(1);
      expect(service.registerPushToken).toHaveBeenCalled();
    });

    it('does not ask again once the prompt was shown', async () => {
      dev.getPermissionStatus.mockResolvedValue('undetermined');
      flags.wasPermissionPrompted.mockResolvedValue(true);

      await act(() => useNotificationsStore.getState().syncRegistration('user-1'));

      expect(dev.requestPermission).not.toHaveBeenCalled();
      expect(service.registerPushToken).not.toHaveBeenCalled();
    });

    it('stays off when the user switched push off on this device', async () => {
      flags.isDeviceDisabled.mockResolvedValue(true);

      await act(() => useNotificationsStore.getState().syncRegistration('user-1'));

      expect(service.registerPushToken).not.toHaveBeenCalled();
      expect(useNotificationsStore.getState().token).toBeNull();
    });

    it('does not register when the permission is denied', async () => {
      dev.getPermissionStatus.mockResolvedValue('denied');
      await act(() => useNotificationsStore.getState().syncRegistration('user-1'));
      expect(service.registerPushToken).not.toHaveBeenCalled();
      expect(useNotificationsStore.getState().permission).toBe('denied');
    });

    it('records why the device cannot receive pushes', async () => {
      dev.getExpoPushToken.mockResolvedValue({ ok: false, reason: 'simulator' });
      await act(() => useNotificationsStore.getState().syncRegistration('user-1'));
      expect(useNotificationsStore.getState().unavailableReason).toBe('simulator');
      expect(service.registerPushToken).not.toHaveBeenCalled();
    });

    it('swallows a server failure instead of crashing the app launch', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      service.registerPushToken.mockRejectedValue(new Error('offline'));
      await expect(
        act(() => useNotificationsStore.getState().syncRegistration('user-1')),
      ).resolves.not.toThrow();
      expect(useNotificationsStore.getState().token).toBeNull();
      warn.mockRestore();
    });
  });

  describe('enablePush', () => {
    it('shows the system prompt, clears the device opt-out and registers', async () => {
      dev.getPermissionStatus.mockResolvedValue('undetermined');
      dev.requestPermission.mockResolvedValue('granted');

      await act(() => useNotificationsStore.getState().enablePush());

      expect(flags.setDeviceDisabled).toHaveBeenCalledWith(false);
      expect(useNotificationsStore.getState().token).toBe(TOKEN);
      expect(useNotificationsStore.getState().isBusy).toBe(false);
    });

    it('reports a refusal and does not register', async () => {
      dev.getPermissionStatus.mockResolvedValue('undetermined');
      dev.requestPermission.mockResolvedValue('denied');

      await act(() => useNotificationsStore.getState().enablePush());

      expect(service.registerPushToken).not.toHaveBeenCalled();
      expect(useNotificationsStore.getState()).toMatchObject({
        permission: 'denied',
        unavailableReason: 'denied',
        isBusy: false,
      });
    });

    it('exposes a server error', async () => {
      service.registerPushToken.mockRejectedValue(new Error('Impossible d’enregistrer'));
      await act(() => useNotificationsStore.getState().enablePush());
      expect(useNotificationsStore.getState().error).toBe('Impossible d’enregistrer');
      expect(useNotificationsStore.getState().isBusy).toBe(false);
    });
  });

  describe('disablePush', () => {
    it('detaches the device and remembers the choice', async () => {
      useNotificationsStore.setState({ token: TOKEN });

      await act(() => useNotificationsStore.getState().disablePush());

      expect(flags.setDeviceDisabled).toHaveBeenCalledWith(true);
      expect(service.unregisterPushToken).toHaveBeenCalledWith(TOKEN);
      expect(useNotificationsStore.getState().token).toBeNull();
    });

    it('keeps the token and shows the error when the server refuses', async () => {
      useNotificationsStore.setState({ token: TOKEN });
      service.unregisterPushToken.mockRejectedValue(new Error('offline'));

      await act(() => useNotificationsStore.getState().disablePush());

      expect(useNotificationsStore.getState().token).toBe(TOKEN);
      expect(useNotificationsStore.getState().error).toBe('offline');
    });
  });

  describe('preferences', () => {
    it('loads them', async () => {
      service.fetchPreferences.mockResolvedValue({
        friends: false,
        outingInvites: true,
        outingUpdates: true,
      });
      await act(() => useNotificationsStore.getState().loadPreferences('user-1'));
      expect(useNotificationsStore.getState().preferences).toEqual({
        friends: false,
        outingInvites: true,
        outingUpdates: true,
      });
    });

    it('saves a change optimistically', async () => {
      await act(() => useNotificationsStore.getState().setPreference('user-1', 'friends', false));
      expect(service.savePreferences).toHaveBeenCalledWith('user-1', {
        friends: false,
        outingInvites: true,
        outingUpdates: true,
      });
      expect(useNotificationsStore.getState().preferences.friends).toBe(false);
    });

    it('rolls back when the save fails', async () => {
      service.savePreferences.mockRejectedValue(new Error('locked'));
      await act(() =>
        useNotificationsStore.getState().setPreference('user-1', 'outingInvites', false),
      );
      expect(useNotificationsStore.getState().preferences).toEqual(
        DEFAULT_NOTIFICATION_PREFERENCES,
      );
      expect(useNotificationsStore.getState().error).toBe('locked');
    });
  });

  describe('sign-out', () => {
    it('detaches this device before the session ends', async () => {
      useNotificationsStore.setState({ token: TOKEN });
      await runBeforeLogout();
      expect(service.unregisterPushToken).toHaveBeenCalledWith(TOKEN);
    });

    it('does nothing when the device has no token', async () => {
      await runBeforeLogout();
      expect(service.unregisterPushToken).not.toHaveBeenCalled();
    });

    it('never blocks the sign-out when detaching fails', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      useNotificationsStore.setState({ token: TOKEN });
      service.unregisterPushToken.mockRejectedValue(new Error('offline'));
      await expect(runBeforeLogout()).resolves.toBeUndefined();
      warn.mockRestore();
    });

    it('forgets the token and preferences of the previous account', () => {
      useNotificationsStore.setState({
        token: TOKEN,
        preferences: { friends: false, outingInvites: false, outingUpdates: true },
      });
      resetUserScopedStores();
      expect(useNotificationsStore.getState().token).toBeNull();
      expect(useNotificationsStore.getState().preferences).toEqual(
        DEFAULT_NOTIFICATION_PREFERENCES,
      );
    });
  });
});
