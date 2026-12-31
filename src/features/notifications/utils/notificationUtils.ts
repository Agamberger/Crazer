import { IconName } from '@/shared/components';
import { formatOutingDate } from '@/features/outings/utils/hubSummaryUtils';
import { AppNotification, NotificationEntry } from '../types';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_DAYS = 7;

const ICONS: Record<AppNotification['type'], IconName> = {
  friend_request: 'person-add',
  friend_accepted: 'people',
  outing_invite: 'mail',
  outing_reminder: 'alarm',
  outing_answer: 'chatbubble',
  outing_date: 'calendar',
  outing_change: 'create',
  outing_deleted: 'close',
  other: 'notifications',
};

export const notificationIcon = (type: AppNotification['type']): IconName => ICONS[type];

/** The new day of an outing, or the new hour of its programme, in the time zone of the user. */
export const notificationMoment = ({
  type,
  at,
}: Pick<AppNotification, 'type' | 'at'>): string | null => {
  if (!at) return null;
  if (type === 'outing_date') return formatOutingDate(at);
  return new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

const startOfDay = (date: Date): number =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** « à l’instant », « il y a 5 min », « il y a 3 h », « hier », « il y a 4 jours », « 12 déc. ». */
export const formatAge = (createdAt: string, now: Date): string => {
  const date = new Date(createdAt);
  const elapsed = Math.max(now.getTime() - date.getTime(), 0);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS);
  if (elapsed < MINUTE_MS) return 'à l’instant';
  if (elapsed < HOUR_MS) return `il y a ${Math.floor(elapsed / MINUTE_MS)} min`;
  if (days <= 0) return `il y a ${Math.floor(elapsed / HOUR_MS)} h`;
  if (days === 1) return 'hier';
  if (days < WEEK_DAYS) return `il y a ${days} jours`;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

/** French typography: a quote never leaves its marks alone at the end of a line. */
const typeset = (text: string): string =>
  text.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»').replace(/'/g, '’');

/** The sentence in two parts, to put forward the name it starts with. */
export const splitActorName = ({
  actor,
  body,
}: Pick<AppNotification, 'actor' | 'body'>): { name: string; text: string } => {
  const name = actor?.name?.trim() ?? '';
  return name && body.startsWith(name)
    ? { name, text: typeset(body.slice(name.length)) }
    : { name: '', text: typeset(body) };
};

/**
 * Lines of the notification centre: the new ones, then the others.
 * @param newIds the ones already marked as read that the user is still discovering.
 */
export const groupNotifications = (
  notifications: ReadonlyArray<AppNotification>,
  newIds: ReadonlySet<string>,
): NotificationEntry[] => {
  const lines = notifications.map((notification) => ({
    kind: 'notification' as const,
    notification,
    isNew: !notification.isRead || newIds.has(notification.id),
  }));
  const fresh = lines.filter(({ isNew }) => isNew);
  const older = lines.filter(({ isNew }) => !isNew);
  return [
    ...(fresh.length > 0 ? [{ kind: 'title' as const, title: 'Nouvelles' as const }] : []),
    ...fresh,
    ...(fresh.length > 0 && older.length > 0
      ? [{ kind: 'title' as const, title: 'Plus tôt' as const }]
      : []),
    ...older,
  ];
};
