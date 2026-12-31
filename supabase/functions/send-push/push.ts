/**
 * Pure helpers of the `send-push` Edge Function (no Deno API, so they are unit-tested with Jest).
 * Expo Push API reference: https://docs.expo.dev/push-notifications/sending-notifications/
 */

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/** Expo accepts at most 100 messages per request. */
export const EXPO_MAX_BATCH = 100;

/** Android channel created by the app (`ANDROID_CHANNEL_ID`). */
export const ANDROID_CHANNEL_ID = 'default';

export interface NotificationRow {
  id: string;
  user_id: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  sent_at: string | null;
}

export interface PushTokenRow {
  token: string;
}

export interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: 'default';
  channelId: string;
}

export interface ExpoTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

/** One message per device of the user. */
export function buildMessages(
  notification: Pick<NotificationRow, 'title' | 'body' | 'data'>,
  tokens: PushTokenRow[],
): ExpoMessage[] {
  return tokens.map(({ token }) => ({
    to: token,
    title: notification.title,
    body: notification.body,
    data: notification.data ?? {},
    sound: 'default',
    channelId: ANDROID_CHANNEL_ID,
  }));
}

export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

/**
 * Tokens Expo reports as permanently invalid (app uninstalled, push turned off in the system
 * settings): they must be deleted so nobody keeps sending to them.
 * Tickets come back in the same order as the messages.
 */
export function findInvalidTokens(messages: ExpoMessage[], tickets: ExpoTicket[]): string[] {
  const invalid: string[] = [];
  tickets.forEach((ticket, index) => {
    if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
      const message = messages[index];
      if (message) invalid.push(message.to);
    }
  });
  return invalid;
}

export function countDelivered(tickets: ExpoTicket[]): number {
  return tickets.filter((ticket) => ticket.status === 'ok').length;
}

/** Constant-time comparison of the shared webhook secret. */
export function secretsMatch(received: string | null, expected: string | undefined): boolean {
  if (!received || !expected || received.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= received.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads `notification_id` from the webhook body; null if it is missing or not a UUID. */
export function parseNotificationId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const id = (body as Record<string, unknown>).notification_id;
  return typeof id === 'string' && UUID_PATTERN.test(id) ? id : null;
}
