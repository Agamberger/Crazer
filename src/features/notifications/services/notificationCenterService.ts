import { supabase } from '@/shared/lib/supabase';
import { AppNotification, NOTIFICATION_TYPES, NotificationType } from '../types';
import { getNotificationRoute } from '../utils/notificationRoute';

/** Older ones are not worth scrolling to. */
export const NOTIFICATIONS_SHOWN = 50;

const COLUMNS =
  'id, type, body, data, created_at, read_at, ' +
  'actor:profiles!notifications_actor_id_fkey(id, full_name, avatar_url)';

interface NotificationRecord {
  id: string;
  type: string;
  body: string;
  data: unknown;
  created_at: string;
  read_at: string | null;
  actor: { id: string; full_name: string | null; avatar_url: string | null } | null;
}

const isKnownType = (type: string): type is NotificationType =>
  NOTIFICATION_TYPES.some((known) => known === type);

const readMoment = (data: unknown): string | null => {
  if (typeof data !== 'object' || data === null || !('at' in data)) return null;
  const { at } = data;
  return typeof at === 'string' && !Number.isNaN(Date.parse(at)) ? at : null;
};

const toNotification = (row: NotificationRecord): AppNotification => ({
  id: row.id,
  type: isKnownType(row.type) ? row.type : 'other',
  body: row.body,
  at: readMoment(row.data),
  route: getNotificationRoute(row.data),
  createdAt: row.created_at,
  isRead: row.read_at !== null,
  actor: row.actor
    ? { id: row.actor.id, name: row.actor.full_name, avatarUrl: row.actor.avatar_url }
    : null,
});

let subscriptionCounter = 0;

/** History of the notifications of the user. */
export const notificationCenterService = {
  /**
   * @returns the latest notifications, the most recent first.
   * @throws Error when they cannot be read.
   */
  fetchRecent: async (userId: string): Promise<AppNotification[]> => {
    const { data, error } = await supabase
      .from('notifications')
      .select(COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(NOTIFICATIONS_SHOWN)
      .overrideTypes<NotificationRecord[], { merge: false }>();
    if (error) throw new Error(`Impossible de charger tes notifications : ${error.message}`);
    return data.map(toNotification);
  },

  /**
   * Marks everything up to a notification as read.
   * @param until `createdAt` of the most recent one shown.
   * @throws Error when it could not be saved.
   */
  markRead: async (until: string): Promise<void> => {
    const { error } = await supabase.rpc('mark_notifications_read', { p_until: until });
    if (error) throw new Error(error.message);
  },

  /** Live updates of the user's notifications. Returns the unsubscribe function. */
  subscribe: (userId: string, onChange: () => void): (() => void) => {
    subscriptionCounter += 1;
    const channel = supabase
      .channel(`notifications-${userId}-${subscriptionCounter}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        onChange,
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
