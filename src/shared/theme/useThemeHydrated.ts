import { useEffect, useState } from 'react';
import { useThemeStore } from './store/useThemeStore';

/**
 * Whether the theme saved on the device has been read. Until then the active theme is the
 * default one, so the app should not be shown yet.
 * @returns true once the saved theme is applied (or when there was none).
 */
export function useThemeHydrated(): boolean {
  const [isHydrated, setIsHydrated] = useState(() => useThemeStore.persist.hasHydrated());

  useEffect(() => {
    if (useThemeStore.persist.hasHydrated()) {
      setIsHydrated(true);
      return undefined;
    }
    return useThemeStore.persist.onFinishHydration(() => setIsHydrated(true));
  }, []);

  return isHydrated;
}
