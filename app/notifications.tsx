import React from 'react';
import { Href, useRouter } from 'expo-router';
import { NotificationCenter } from '@/features/notifications';

/** `/notifications`: opened by the bell of the home; closing it goes back there. */
export default function NotificationsRoute() {
  const router = useRouter();

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  return <NotificationCenter onClose={close} onOpen={(route) => router.push(route as Href)} />;
}
