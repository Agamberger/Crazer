// Supabase Edge Function (Deno): sends the push notification of one `notifications` row.
// Called by the `notifications_dispatch` database trigger through pg_net.
//
// Secrets (supabase secrets set ...):
//   PUSH_WEBHOOK_SECRET : shared with the database (Vault secret `push_webhook_secret`)
//   EXPO_ACCESS_TOKEN   : optional, only if "Enhanced Security for Push Notifications" is on in Expo
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  EXPO_MAX_BATCH,
  EXPO_PUSH_URL,
  buildMessages,
  chunk,
  countDelivered,
  findInvalidTokens,
  parseNotificationId,
  secretsMatch,
  type ExpoMessage,
  type ExpoTicket,
  type NotificationRow,
  type PushTokenRow,
} from './push.ts';

const json = (status: number, body: Record<string, unknown>): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function sendBatch(messages: ExpoMessage[]): Promise<ExpoTicket[]> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(messages),
  });
  if (!response.ok) throw new Error(`Expo Push API answered ${response.status}`);
  const payload = (await response.json()) as { data?: ExpoTicket[] };
  return payload.data ?? [];
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method !== 'POST') return json(405, { error: 'method not allowed' });
  if (!secretsMatch(request.headers.get('x-webhook-secret'), Deno.env.get('PUSH_WEBHOOK_SECRET'))) {
    return json(401, { error: 'unauthorized' });
  }

  const notificationId = parseNotificationId(await request.json().catch(() => null));
  if (!notificationId) return json(400, { error: 'notification_id (uuid) is required' });

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } },
  );

  const { data: notification, error: notificationError } = await supabase
    .from('notifications')
    .select('id, user_id, title, body, data, sent_at')
    .eq('id', notificationId)
    .maybeSingle<NotificationRow>();
  if (notificationError) return json(500, { error: notificationError.message });
  if (!notification) return json(404, { error: 'notification not found' });
  if (notification.sent_at) return json(200, { skipped: 'already sent' });

  const { data: tokens, error: tokensError } = await supabase
    .from('push_tokens')
    .select('token')
    .eq('user_id', notification.user_id)
    .returns<PushTokenRow[]>();
  if (tokensError) return json(500, { error: tokensError.message });
  if (!tokens || tokens.length === 0) return json(200, { delivered: 0, reason: 'no device' });

  const messages = buildMessages(notification, tokens);
  const tickets: ExpoTicket[] = [];
  try {
    for (const batch of chunk(messages, EXPO_MAX_BATCH)) tickets.push(...(await sendBatch(batch)));
  } catch (err: unknown) {
    return json(502, { error: err instanceof Error ? err.message : 'Expo Push API failure' });
  }

  const invalidTokens = findInvalidTokens(messages, tickets);
  if (invalidTokens.length > 0) {
    await supabase.from('push_tokens').delete().in('token', invalidTokens);
  }

  const delivered = countDelivered(tickets);
  if (delivered > 0) {
    await supabase
      .from('notifications')
      .update({ sent_at: new Date().toISOString() })
      .eq('id', notification.id);
  }
  return json(200, { delivered, removedTokens: invalidTokens.length });
});
