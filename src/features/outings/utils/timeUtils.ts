export const MINUTES_PER_DAY = 24 * 60;

const pad = (n: number): string => String(n).padStart(2, '0');

/** `HH:mm` → minutes since midnight. */
export const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

/** Minutes since midnight → `HH:mm` (wraps after midnight). */
export const fromMinutes = (minutes: number): string => {
  const wrapped = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${pad(Math.floor(wrapped / 60))}:${pad(wrapped % 60)}`;
};

/** Local time of a date, in minutes since midnight. */
export const minutesOfDate = (date: Date): number => date.getHours() * 60 + date.getMinutes();

/** Length in minutes → « 1h30 », « 2h », « 45 min »; `null` without any. */
export const formatDuration = (minutes: number | null): string | null => {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest > 0 ? `${hours}h${pad(rest)}` : `${hours}h`;
};
