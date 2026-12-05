/* eslint-disable @typescript-eslint/no-var-requires */
import React from 'react';
import { act, render } from '@testing-library/react-native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useThemeStore } from '@/shared/theme';
import RootLayout from '../_layout';

jest.mock('expo-font', () => ({ useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-status-bar', () => {
  const ReactLib = require('react');
  return { StatusBar: (props: object) => ReactLib.createElement('StatusBar', props) };
});
jest.mock('expo-router', () => {
  const ReactLib = require('react');
  const Stack = ({
    children,
    screenOptions,
  }: {
    children: React.ReactNode;
    screenOptions: object;
  }) => ReactLib.createElement('Stack', { screenOptions }, children);
  const StackScreen = () => null;
  StackScreen.displayName = 'Stack.Screen';
  Stack.Screen = StackScreen;
  return {
    Stack,
    useRouter: () => ({ replace: mockReplace }),
    useSegments: () => ['(tabs)'],
  };
});
jest.mock('@/features/auth', () => ({
  useAuthStore: (selector: (state: object) => unknown) =>
    selector({ isInitialized: true, session: null, initializeAuth: jest.fn() }),
}));
jest.mock('@/shared/components/Toast', () => ({ ToastHost: () => null }));

const mockReplace = jest.fn();
const mockedUseFonts = useFonts as jest.Mock;

describe('RootLayout', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    useThemeStore.setState({ themeName: 'night' });
  });

  it('keeps the splash screen until the saved theme is read', () => {
    mockedUseFonts.mockReturnValue([true, null]);
    let finishHydration: () => void = () => undefined;
    jest.spyOn(useThemeStore.persist, 'hasHydrated').mockReturnValue(false);
    jest.spyOn(useThemeStore.persist, 'onFinishHydration').mockImplementation((listener) => {
      finishHydration = () => listener({ themeName: 'sun', setTheme: jest.fn() });
      return () => undefined;
    });
    const { toJSON, UNSAFE_getByType } = render(<RootLayout />);

    expect(toJSON()).toBeNull();
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();

    act(() => {
      useThemeStore.setState({ themeName: 'sun' });
      finishHydration();
    });

    expect(UNSAFE_getByType('Stack' as unknown as React.ComponentType)).toBeTruthy();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
  });

  it('renders nothing and keeps the splash screen while fonts load', () => {
    mockedUseFonts.mockReturnValue([false, null]);
    const { toJSON } = render(<RootLayout />);

    expect(toJSON()).toBeNull();
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('shows the app and hides the splash screen once fonts are loaded', () => {
    mockedUseFonts.mockReturnValue([true, null]);
    const { UNSAFE_getByType } = render(<RootLayout />);

    expect(UNSAFE_getByType('Stack' as unknown as React.ComponentType)).toBeTruthy();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
    // Signed out: sent to the login screen.
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/login');
  });

  it('still opens the app with the system font if fonts fail to load', () => {
    mockedUseFonts.mockReturnValue([false, new Error('network')]);
    const { toJSON } = render(<RootLayout />);
    expect(toJSON()).not.toBeNull();
  });

  it('follows the theme for the status bar and backgrounds', () => {
    mockedUseFonts.mockReturnValue([true, null]);
    const { UNSAFE_getByType } = render(<RootLayout />);
    const statusBar = () => UNSAFE_getByType('StatusBar' as unknown as React.ComponentType);
    const stack = () => UNSAFE_getByType('Stack' as unknown as React.ComponentType);

    expect(statusBar().props.style).toBe('light');
    expect(stack().props.screenOptions.contentStyle).toEqual({ backgroundColor: '#14121F' });
    expect(SystemUI.setBackgroundColorAsync).toHaveBeenLastCalledWith('#14121F');

    act(() => useThemeStore.getState().setTheme('sun'));

    expect(statusBar().props.style).toBe('dark');
    expect(stack().props.screenOptions.contentStyle).toEqual({ backgroundColor: '#FFF6E5' });
    expect(SystemUI.setBackgroundColorAsync).toHaveBeenLastCalledWith('#FFF6E5');
  });
});
