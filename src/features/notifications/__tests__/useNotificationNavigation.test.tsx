import { Platform } from 'react-native';
import { renderHook } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useNotificationNavigation } from '../hooks/useNotificationNavigation';

jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  useLastNotificationResponse: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
}));

const DEFAULT_ACTION = 'expo.modules.notifications.actions.DEFAULT';
const mockResponse = (data: unknown, actionIdentifier = DEFAULT_ACTION) =>
  (Notifications.useLastNotificationResponse as jest.Mock).mockReturnValue({
    actionIdentifier,
    notification: { request: { content: { data } } },
  });

describe('useNotificationNavigation', () => {
  const router = useRouter();

  beforeEach(() => {
    jest.clearAllMocks();
    (Notifications.useLastNotificationResponse as jest.Mock).mockReturnValue(undefined);
  });

  it('opens the route carried by the tapped notification, once', () => {
    mockResponse({ route: '/outing/abc' });
    renderHook(() => useNotificationNavigation(true));
    expect(router.push).toHaveBeenCalledWith('/outing/abc');
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it('waits for the user to be signed in', () => {
    mockResponse({ route: '/outing/abc' });
    const { rerender } = renderHook(({ on }: { on: boolean }) => useNotificationNavigation(on), {
      initialProps: { on: false },
    });
    expect(router.push).not.toHaveBeenCalled();
    rerender({ on: true });
    expect(router.push).toHaveBeenCalledWith('/outing/abc');
  });

  it('ignores a notification without a safe route', () => {
    mockResponse({ route: 'https://evil.example.com' });
    renderHook(() => useNotificationNavigation(true));
    expect(router.push).not.toHaveBeenCalled();
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it('ignores actions other than the tap itself', () => {
    mockResponse({ route: '/outing/abc' }, 'dismiss');
    renderHook(() => useNotificationNavigation(true));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('does nothing without a notification response', () => {
    renderHook(() => useNotificationNavigation(true));
    expect(router.push).not.toHaveBeenCalled();
  });

  describe('on the web', () => {
    const originalOS = Platform.OS;
    beforeEach(() => {
      Platform.OS = 'web';
      // expo-notifications throws UnavailabilityError for this hook on the web.
      (Notifications.useLastNotificationResponse as jest.Mock).mockImplementation(() => {
        throw new Error('ExpoNotifications.getLastNotificationResponse is not available on web');
      });
    });
    afterEach(() => {
      Platform.OS = originalOS;
    });

    it('does not read the last notification response (not available on the web)', () => {
      expect(() => renderHook(() => useNotificationNavigation(true))).not.toThrow();
      expect(Notifications.useLastNotificationResponse).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
    });
  });
});
