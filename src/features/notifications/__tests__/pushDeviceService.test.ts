import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  getExpoPushToken,
  getPermissionStatus,
  getPushPlatform,
  isPushSupported,
  requestPermission,
} from '../services/pushDeviceService';

jest.mock('expo-device', () => ({
  __esModule: true,
  isDevice: true,
  deviceName: 'iPhone de Sam',
  modelName: 'iPhone',
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { eas: { projectId: 'project-1' } } }, easConfig: undefined },
}));
jest.mock('expo-notifications', () => ({
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' },
  AndroidImportance: { HIGH: 4 },
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
  setNotificationHandler: jest.fn(),
}));

const setPlatform = (os: string) => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
};
const setIsDevice = (value: boolean) => {
  (jest.requireMock('expo-device') as { isDevice: boolean }).isDevice = value;
};

describe('pushDeviceService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPlatform('ios');
    setIsDevice(true);
  });

  it('supports iOS and Android only', () => {
    expect(isPushSupported()).toBe(true);
    expect(getPushPlatform()).toBe('ios');
    setPlatform('web');
    expect(isPushSupported()).toBe(false);
    expect(getPushPlatform()).toBeNull();
  });

  it('maps the system permission status', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
    expect(await getPermissionStatus()).toBe('granted');
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
    expect(await getPermissionStatus()).toBe('denied');
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'undetermined' });
    expect(await getPermissionStatus()).toBe('undetermined');
  });

  it('reports "denied" on the web without calling the system', async () => {
    setPlatform('web');
    expect(await getPermissionStatus()).toBe('denied');
    expect(await requestPermission()).toBe('denied');
    expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('shows the system prompt through requestPermission', async () => {
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
    expect(await requestPermission()).toBe('granted');
  });

  describe('getExpoPushToken', () => {
    it('returns the Expo token using the EAS project id', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValue({
        data: 'ExponentPushToken[xyz]',
      });
      expect(await getExpoPushToken()).toEqual({ ok: true, token: 'ExponentPushToken[xyz]' });
      expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'project-1' });
      expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    });

    it('creates the Android channel before asking for the token', async () => {
      setPlatform('android');
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValue({
        data: 'ExponentPushToken[xyz]',
      });
      await getExpoPushToken();
      expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
        'default',
        expect.objectContaining({ name: 'Crazer' }),
      );
    });

    it('fails on the web and on simulators', async () => {
      setPlatform('web');
      expect(await getExpoPushToken()).toEqual({ ok: false, reason: 'web' });
      setPlatform('ios');
      setIsDevice(false);
      expect(await getExpoPushToken()).toEqual({ ok: false, reason: 'simulator' });
    });

    it('never prompts: a missing permission is reported as denied', async () => {
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
        status: 'undetermined',
      });
      expect(await getExpoPushToken()).toEqual({ ok: false, reason: 'denied' });
      expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    });

    it('reports an error when Expo cannot deliver a token', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockRejectedValue(new Error('no fcm'));
      expect(await getExpoPushToken()).toEqual({ ok: false, reason: 'error' });
      warn.mockRestore();
    });
  });
});
