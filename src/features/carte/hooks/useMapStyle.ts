import { useEffect, useMemo, useState } from 'react';
import { useTheme } from '@/shared/theme';
import { MAP_STYLE_RETRY_MS, MAP_STYLE_URLS, THEMED_MAP_BASE_STYLE } from '../constants';
import { getLoadedMapStyle, loadMapStyle } from '../services/mapStyleService';
import { MapStyleMode } from '../types/carte';
import { MapStyleDocument, MapStyleSource, themeMapStyle } from '../utils/themedMapStyle';

const THEMED_BASE_URL = MAP_STYLE_URLS[THEMED_MAP_BASE_STYLE];

/**
 * The style the map is drawn from. An OpenFreeMap style is its URL; the `theme` style is the
 * base style recolored with the active app theme. Until that base is downloaded (or if it
 * cannot be), the OpenFreeMap style of the theme's brightness is used instead; a failed download
 * is tried again every `MAP_STYLE_RETRY_MS`.
 * @param mode the map style picked by the user.
 * @returns a style URL or a style document.
 */
export const useMapStyle = (mode: MapStyleMode): MapStyleSource => {
  const { palette } = useTheme();
  const isThemed = mode === 'theme';
  const [baseStyle, setBaseStyle] = useState<MapStyleDocument | null>(() =>
    getLoadedMapStyle(THEMED_BASE_URL),
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isThemed || baseStyle) return undefined;
    let isActive = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    loadMapStyle(THEMED_BASE_URL)
      .then((style) => {
        if (isActive) setBaseStyle(style);
      })
      .catch((error: unknown) => {
        console.warn('[useMapStyle] Theme map style unavailable', error);
        if (isActive) retryTimer = setTimeout(() => setAttempt((n) => n + 1), MAP_STYLE_RETRY_MS);
      });
    return () => {
      isActive = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [isThemed, baseStyle, attempt]);

  return useMemo(() => {
    if (!isThemed) return MAP_STYLE_URLS[mode];
    if (baseStyle) return themeMapStyle(baseStyle, palette);
    return MAP_STYLE_URLS[palette.scheme === 'dark' ? 'dark' : 'positron'];
  }, [isThemed, mode, baseStyle, palette]);
};
