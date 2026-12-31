import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useNotificationCenterStore } from '../store/useNotificationCenterStore';
import { NotificationEntry } from '../types';
import { groupNotifications } from '../utils/notificationUtils';

export interface UseNotificationCenterResult {
  entries: NotificationEntry[];
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * Content of the notification screen. What is on screen is read, but stays among the new ones until
 * the user leaves.
 */
export const useNotificationCenter = (userId: string | null): UseNotificationCenterResult => {
  const notifications = useNotificationCenterStore((state) => state.notifications);
  const isLoading = useNotificationCenterStore((state) => state.isLoading);
  const error = useNotificationCenterStore((state) => state.error);
  const load = useNotificationCenterStore((state) => state.load);
  const markAllRead = useNotificationCenterStore((state) => state.markAllRead);
  const [newIds, setNewIds] = useState<ReadonlySet<string>>(new Set());

  useFocusEffect(
    useCallback(() => {
      const unread = notifications.filter(({ isRead }) => !isRead);
      if (unread.length === 0) return;
      setNewIds((current) => new Set([...current, ...unread.map(({ id }) => id)]));
      void markAllRead();
    }, [notifications, markAllRead]),
  );

  const entries = useMemo(() => groupNotifications(notifications, newIds), [notifications, newIds]);
  const refresh = useCallback(() => {
    if (userId) void load(userId);
  }, [userId, load]);

  return { entries, isLoading, error, refresh };
};
