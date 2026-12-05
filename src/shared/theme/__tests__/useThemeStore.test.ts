import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';
import { THEME_STORAGE_KEY, useThemeStore } from '../store/useThemeStore';
import { getActiveTheme, useTheme } from '../useTheme';

describe('useThemeStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useThemeStore.setState({ themeName: 'night' });
  });

  it('starts on the night theme', () => {
    expect(useThemeStore.getState().themeName).toBe('night');
    expect(getActiveTheme().name).toBe('night');
  });

  it('switches theme and re-renders consumers', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.colors.background).toBe('#14121F');

    act(() => useThemeStore.getState().setTheme('mint'));

    expect(result.current.name).toBe('mint');
    expect(result.current.colors.background).toBe('#EEF8F3');
  });

  it('saves the choice on the device', async () => {
    act(() => useThemeStore.getState().setTheme('candy'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
    expect(JSON.parse(stored ?? '{}').state).toEqual({ themeName: 'candy' });
  });

  it('restores a saved theme', async () => {
    await AsyncStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ state: { themeName: 'sun' }, version: 0 }),
    );
    await useThemeStore.persist.rehydrate();
    expect(useThemeStore.getState().themeName).toBe('sun');
  });

  it('falls back to the default when the saved theme no longer exists', async () => {
    await AsyncStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ state: { themeName: 'ocean' }, version: 0 }),
    );
    await useThemeStore.persist.rehydrate();
    expect(useThemeStore.getState().themeName).toBe('night');
  });
});
