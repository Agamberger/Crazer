import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_THEME_NAME, isThemeName, ThemeName } from '../palettes';

export interface ThemeState {
  themeName: ThemeName;
  setTheme: (name: ThemeName) => void;
}

export const THEME_STORAGE_KEY = 'crazer.theme';

/**
 * Selected theme. Persisted on the device (not tied to the account), so it survives sign-out.
 */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeName: DEFAULT_THEME_NAME,
      setTheme: (name) => set({ themeName: name }),
    }),
    {
      name: THEME_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ themeName: state.themeName }),
      // A theme removed in a later version falls back to the default.
      merge: (persisted, current) => {
        const stored = (persisted as Partial<ThemeState> | undefined)?.themeName;
        return { ...current, themeName: isThemeName(stored) ? stored : current.themeName };
      },
    },
  ),
);
