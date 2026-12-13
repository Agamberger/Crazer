import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { isSameDay, startOfDay } from '../utils/calendarUtils';

const nextMidnightDelayMs = (now: Date): number =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();

/**
 * Start of the current day, kept up to date while the app stays open: it moves on at midnight and
 * when the app comes back to the foreground. The same `Date` is returned until the day changes.
 *
 * @returns Local midnight of today.
 */
export const useToday = (): Date => {
  const [today, setToday] = useState(() => startOfDay(new Date()));

  useEffect(() => {
    const refresh = () =>
      setToday((current) => {
        const now = new Date();
        return isSameDay(current, now) ? current : startOfDay(now);
      });

    const timer = setTimeout(refresh, nextMidnightDelayMs(new Date()) + 1);
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refresh();
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [today]);

  return today;
};
