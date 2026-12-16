import { useEffect } from 'react';
import { useNotificationsStore } from '../store/useNotificationsStore';

/**
 * Keeps this device's push token linked to the signed-in user and loads their preferences.
 * Mount once at the app root with the current user id (null while signed out).
 */
export function usePushRegistration(userId: string | null): void {
  const syncRegistration = useNotificationsStore((state) => state.syncRegistration);
  const loadPreferences = useNotificationsStore((state) => state.loadPreferences);

  useEffect(() => {
    if (!userId) return;
    void syncRegistration(userId);
    void loadPreferences(userId);
  }, [userId, syncRegistration, loadPreferences]);
}
