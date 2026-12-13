import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { isSameDay, startOfDay } from '../utils/calendarUtils';

const currentDate = (): Date => new Date(Date.now());

const nextMidnightDelayMs = (now: Date): number =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();

/**
 * Start of the current day, kept up to date while the app stays open: it moves on at midnight and
 * when the app comes back to the foreground. The same `Date` is returned until the day changes.
 * The midnight check reschedules itself, so a timer that fires early or late does not stop it.
 *
 * @returns Local midnight of today.
 */
export const useToday = (): Date => {
  const [today, setToday] = useState(() => startOfDay(currentDate()));

  useEffect(() => {
    const refresh = () =>
      setToday((current) => {
        const now = currentDate();
        return isSameDay(current, now) ? current : startOfDay(now);
      });

    let timer: ReturnType<typeof setTimeout>;
    const scheduleNextCheck = () => {
      timer = setTimeout(
        () => {
          refresh();
          scheduleNextCheck();
        },
        nextMidnightDelayMs(currentDate()) + 1,
      );
    };
    scheduleNextCheck();

    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refresh();
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return today;
};
