import React from 'react';
import { Linking } from 'react-native';
import { useAuthStore } from '@/features/auth';
import { useNotificationsStore } from '../store/useNotificationsStore';
import { NotificationCategory } from '../types';
import { NotificationSettingsView } from './NotificationSettingsView';

export interface NotificationSettingsSectionProps {
  testID?: string;
}

/** "Notifications" section of the profile, wired to the notifications store. */
export const NotificationSettingsSection: React.FC<NotificationSettingsSectionProps> = ({
  testID,
}) => {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const permission = useNotificationsStore((state) => state.permission);
  const token = useNotificationsStore((state) => state.token);
  const unavailableReason = useNotificationsStore((state) => state.unavailableReason);
  const preferences = useNotificationsStore((state) => state.preferences);
  const isBusy = useNotificationsStore((state) => state.isBusy);
  const error = useNotificationsStore((state) => state.error);
  const enablePush = useNotificationsStore((state) => state.enablePush);
  const disablePush = useNotificationsStore((state) => state.disablePush);
  const setPreference = useNotificationsStore((state) => state.setPreference);

  if (!userId) return null;

  return (
    <NotificationSettingsView
      permission={permission}
      pushEnabled={token !== null}
      unavailableReason={unavailableReason}
      preferences={preferences}
      isBusy={isBusy}
      error={error}
      onTogglePush={(value) => void (value ? enablePush() : disablePush())}
      onTogglePreference={(category: NotificationCategory, value: boolean) =>
        void setPreference(userId, category, value)
      }
      onOpenSystemSettings={() => void Linking.openSettings()}
      testID={testID}
    />
  );
};
