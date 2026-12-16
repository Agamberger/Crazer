import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { getNotificationRoute } from '../utils/notificationRoute';

/**
 * Opens the screen a tapped notification points to (`data.route`), whether the app was
 * in the background or launched by the tap. Does nothing while `enabled` is false
 * (e.g. signed out): the tap is kept and handled once the user is signed in.
 * Does nothing on the web: `expo-notifications` has no « last notification response » there
 * (reading it throws and blanks the whole app).
 */
export function useNotificationNavigation(enabled: boolean): void {
  const router = useRouter();
  // `Platform.OS` never changes during a session: the hook is either always or never called.
  const lastResponse =
    Platform.OS === 'web'
      ? undefined
      : // eslint-disable-next-line react-hooks/rules-of-hooks
        Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!enabled || !lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

    const route = getNotificationRoute(lastResponse.notification.request.content.data);
    Notifications.clearLastNotificationResponse();
    if (route) router.push(route as never);
  }, [enabled, lastResponse, router]);
}
