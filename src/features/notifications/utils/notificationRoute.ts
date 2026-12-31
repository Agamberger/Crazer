/**
 * Reads the in-app route carried by a notification payload (`data.route`).
 * Only absolute in-app paths are accepted: a payload must never be able to send the
 * user to an external URL or to a protocol handler.
 */
export function getNotificationRoute(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const route = (data as Record<string, unknown>).route;
  if (typeof route !== 'string') return null;
  if (!route.startsWith('/') || route.startsWith('//') || route.includes('://')) return null;
  return route;
}
