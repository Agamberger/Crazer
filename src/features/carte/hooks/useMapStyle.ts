import { useEffect, useMemo, useState } from 'react';
import { useTheme } from '@/shared/theme';
import { MAP_STYLE_URLS, THEMED_MAP_BASE_STYLE } from '../constants';
import { getLoadedMapStyle, loadMapStyle } from '../services/mapStyleService';
import { MapStyleMode } from '../types/carte';
import { MapStyleDocument, MapStyleSource, themeMapStyle } from '../utils/themedMapStyle';

const THEMED_BASE_URL = MAP_STYLE_URLS[THEMED_MAP_BASE_STYLE];

/**
 * The style the map is drawn from. An OpenFreeMap style is its URL; the `theme` style is the
 * base style recolored with the active app theme. Until that base is downloaded (or if it
 * cannot be), the OpenFreeMap style of the theme's brightness is used instead.
 * @param mode the map style picked by the user.
 * @returns a style URL or a style document.
 */
export const useMapStyle = (mode: MapStyleMode): MapStyleSource => {
  const { palette } = useTheme();
  const isThemed = mode === 'theme';
  const [baseStyle, setBaseStyle] = useState<MapStyleDocument | null>(() =>
    getLoadedMapStyle(THEMED_BASE_URL),
  );

  useEffect(() => {
    if (!isThemed || baseStyle) return undefined;
    let isActive = true;
    loadMapStyle(THEMED_BASE_URL)
      .then((style) => {
        if (isActive) setBaseStyle(style);
      })
      .catch((error: unknown) => {
        console.warn('[useMapStyle] Style de carte du thème indisponible', error);
      });
    return () => {
      isActive = false;
    };
  }, [isThemed, baseStyle]);

  return useMemo(() => {
    if (!isThemed) return MAP_STYLE_URLS[mode];
    if (baseStyle) return themeMapStyle(baseStyle, palette);
    return MAP_STYLE_URLS[palette.scheme === 'dark' ? 'dark' : 'positron'];
  }, [isThemed, mode, baseStyle, palette]);
};
