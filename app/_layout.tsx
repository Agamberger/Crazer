import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from '@/shared/components/Toast';
import { useAuthStore } from '@/features/auth';
import { useAppFonts, useTheme } from '@/shared/theme';

// Keep the splash screen until the fonts are ready, so text never flashes in the system font.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const { colors, scheme } = useTheme();
  const { ready: fontsReady } = useAppFonts();

  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsReady]);

  // Native root view behind the app (visible during transitions and keyboard animations).
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);

  const isInitialized = useAuthStore((state) => state.isInitialized);
  const session = useAuthStore((state) => state.session);
  const initializeAuth = useAuthStore((state) => state.initializeAuth);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    // Navigation needs the Stack below to be mounted.
    if (!isInitialized || !fontsReady) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      // Signed out: go to the login screen.
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      // Signed in: go to the tabs.
      router.replace('/(tabs)');
    }
  }, [isInitialized, fontsReady, session, segments, router]);

  if (!fontsReady) return null;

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
        <Stack.Screen name="outing/create" options={{ presentation: 'modal' }} />
        <Stack.Screen name="outing/[id]/join" options={{ presentation: 'modal' }} />
        <Stack.Screen name="outing/[id]/index" />
        <Stack.Screen name="outing/[id]/planning" />
      </Stack>
      <ToastHost />
    </SafeAreaProvider>
  );
}
