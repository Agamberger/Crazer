import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from '@/shared/components/Toast';
import { useAuthStore } from '@/features/auth';
import {
  configureForegroundHandler,
  useNotificationFeed,
  useNotificationNavigation,
  usePushRegistration,
} from '@/features/notifications';
import { useAppFonts, useTheme, useThemeHydrated } from '@/shared/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureForegroundHandler();

export default function RootLayout() {
  const { colors, scheme } = useTheme();
  const { ready: fontsReady } = useAppFonts();
  const isThemeHydrated = useThemeHydrated();
  const isAppReady = fontsReady && isThemeHydrated;

  useEffect(() => {
    if (isAppReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [isAppReady]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);

  const isInitialized = useAuthStore((state) => state.isInitialized);
  const session = useAuthStore((state) => state.session);
  const initializeAuth = useAuthStore((state) => state.initializeAuth);
  const userId = session?.user?.id ?? null;
  usePushRegistration(userId);
  useNotificationFeed(userId);
  useNotificationNavigation(isInitialized && userId !== null);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    if (!isInitialized || !isAppReady) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isInitialized, isAppReady, session, segments, router]);

  if (!isAppReady) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="outing/create" options={{ presentation: 'modal' }} />
        <Stack.Screen name="outing/[id]/index" />
        <Stack.Screen name="outing/[id]/planning" />
      </Stack>
      <ToastHost />
    </SafeAreaProvider>
  );
}
