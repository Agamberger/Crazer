import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const REFRESH_MS = 30_000;

/**
 * Current time, refreshed every 30 seconds and when the app comes back to the foreground.
 * @param enabled stops the refresh when nothing on the screen depends on the time.
 */
export const useNow = (enabled: boolean): Date => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!enabled) return undefined;
    const refresh = () => setNow(new Date());
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [enabled]);

  return now;
};
