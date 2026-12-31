import { create } from 'zustand';
import { bindSetToSession, registerUserScopedStore } from '@/shared/store/sessionReset';
import { notificationCenterService } from '../services/notificationCenterService';
import { AppNotification } from '../types';

interface NotificationCenterState {
  /** The most recent first. */
  notifications: AppNotification[];
  isLoading: boolean;
  error: string | null;

  load: (userId: string) => Promise<void>;
  /** Marks everything loaded as read; a failure is only seen at the next load. */
  markAllRead: () => Promise<void>;
}

/** Number of the last request or change: an answer that started before it is out of date. */
let latestChange = 0;

export const useNotificationCenterStore = create<NotificationCenterState>((set, get) => ({
  notifications: [],
  isLoading: false,
  error: null,

  load: async (userId) => {
    const setLive = bindSetToSession(set);
    latestChange += 1;
    const change = latestChange;
    setLive({ isLoading: true });
    try {
      const notifications = await notificationCenterService.fetchRecent(userId);
      if (change === latestChange) setLive({ notifications, isLoading: false, error: null });
    } catch (err: unknown) {
      if (change !== latestChange) return;
      const message = err instanceof Error ? err.message : 'Chargement impossible.';
      setLive({ isLoading: false, error: message });
    }
  },

  markAllRead: async () => {
    const { notifications } = get();
    if (notifications.every(({ isRead }) => isRead)) return;
    latestChange += 1;
    set({
      notifications: notifications.map((notification) => ({ ...notification, isRead: true })),
      isLoading: false,
    });
    try {
      await notificationCenterService.markRead(notifications[0].createdAt);
    } catch (err: unknown) {
      console.warn('[notifications] Not marked as read', err);
    }
  },
}));

/** Number of notifications the user has not seen. */
export const useUnreadCount = (): number =>
  useNotificationCenterStore(
    ({ notifications }) => notifications.filter(({ isRead }) => !isRead).length,
  );

registerUserScopedStore(useNotificationCenterStore);
