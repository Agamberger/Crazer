export const NOTIFICATION_TYPES = [
  'friend_request',
  'friend_accepted',
  'outing_invite',
  'outing_reminder',
  'outing_answer',
  'outing_date',
  'outing_change',
  'outing_deleted',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Who did it. */
export interface NotificationActor {
  id: string;
  name: string | null;
  avatarUrl: string | null;
}

/** One line of the notification centre. */
export interface AppNotification {
  id: string;
  /** `other`: sent by a more recent version of the server. */
  type: NotificationType | 'other';
  /** Whole sentence, which starts with the name of the actor. */
  body: string;
  /** The new day or hour it is about. */
  at: string | null;
  /** Screen it leads to. */
  route: string | null;
  createdAt: string;
  isRead: boolean;
  /** Unknown for the notifications sent before the centre existed. */
  actor: NotificationActor | null;
}

export type NotificationSectionTitle = 'Nouvelles' | 'Plus tôt';

/** What the list shows, in order. */
export type NotificationEntry =
  | { kind: 'title'; title: NotificationSectionTitle }
  | { kind: 'notification'; notification: AppNotification; isNew: boolean };
