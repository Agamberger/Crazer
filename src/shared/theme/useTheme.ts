import { THEMES } from './createTheme';
import { useThemeStore } from './store/useThemeStore';
import type { Theme } from './types';

/** The active theme. Components re-render when the user picks another one. */
export function useTheme(): Theme {
  const themeName = useThemeStore((state) => state.themeName);
  return THEMES[themeName];
}

/** The active theme outside React (e.g. building HTML strings). Prefer `useTheme` in components. */
export function getActiveTheme(): Theme {
  return THEMES[useThemeStore.getState().themeName];
}
