import { DayKey, DeviceEvent } from '../types';

const pad = (n: number): string => String(n).padStart(2, '0');

/** `YYYY-MM-DD` → « lun. 10 nov. ». */
export const formatDayLabel = (day: DayKey): string => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
};

/** Date → « 19h » / « 19h30 » (local time). */
export const formatClock = (date: Date): string => {
  const minutes = date.getMinutes();
  return minutes === 0 ? `${date.getHours()}h` : `${date.getHours()}h${pad(minutes)}`;
};

/** « 19h – 21h · Dîner chez Paul ». */
export const formatEventLine = (event: DeviceEvent): string =>
  `${formatClock(event.start)} – ${formatClock(event.end)} · ${event.title || 'Sans titre'}`;
