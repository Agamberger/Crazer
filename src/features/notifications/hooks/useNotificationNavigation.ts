import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { getNotificationRoute } from '../utils/notificationRoute';

/**
 * Push responses do not exist on web (the native module is missing and the hook throws).
 * `Platform.OS` never changes at runtime, so the hook order stays stable between renders.
 */
function useLastResponse(): ReturnType<typeof Notifications.useLastNotificationResponse> {
  if (Platform.OS === 'web') return undefined;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return Notifications.useLastNotificationResponse();
}

/**
 * Opens the screen a tapped notification points to (`data.route`), whether the app was
 * in the background or launched by the tap. Does nothing while `enabled` is false
 * (e.g. signed out): the tap is kept and handled once the user is signed in.
 */
export function useNotificationNavigation(enabled: boolean): void {
  const router = useRouter();
  const lastResponse = useLastResponse();

  useEffect(() => {
    if (!enabled || !lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

    const route = getNotificationRoute(lastResponse.notification.request.content.data);
    Notifications.clearLastNotificationResponse();
    if (route) router.push(route as never);
  }, [enabled, lastResponse, router]);
}
