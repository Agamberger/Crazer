import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useDebouncedCallback } from '@/shared/hooks';
import { notificationCenterService } from '../services/notificationCenterService';
import { useNotificationCenterStore } from '../store/useNotificationCenterStore';

/**
 * Keeps the notifications up to date: at sign-in, live, and when the app comes back to the
 * foreground. Mount once at the app root with the current user id (null while signed out).
 */
export const useNotificationFeed = (userId: string | null): void => {
  const load = useNotificationCenterStore((state) => state.load);
  // Several rows change at once when they are marked as read.
  const { run: reload } = useDebouncedCallback(() => {
    if (userId) void load(userId);
  });

  useEffect(() => {
    if (!userId) return undefined;
    void load(userId);
    const unsubscribe = notificationCenterService.subscribe(userId, reload);
    const appState = AppState.addEventListener('change', (status) => {
      if (status === 'active') reload();
    });
    return () => {
      unsubscribe();
      appState.remove();
    };
  }, [userId, load, reload]);
};
