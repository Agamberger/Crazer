/** `2026-11-15T13:00:00Z` → « sam. 15 nov. · 14:00 » (local time). */
export const formatOutingDate = (isoDate: string): string => {
  const date = new Date(isoDate);
  const day = date.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${time}`;
};
