import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, InlineAlert, SectionHeader, Toggle } from '@/shared/components';
import { spacing } from '@/shared/theme';
import {
  NotificationCategory,
  NotificationPreferences,
  PushPermissionStatus,
  PushUnavailableReason,
} from '../types';

export interface NotificationSettingsViewProps {
  permission: PushPermissionStatus;
  /** True when this device is registered and will receive pushes. */
  pushEnabled: boolean;
  unavailableReason: PushUnavailableReason | null;
  preferences: NotificationPreferences;
  isBusy: boolean;
  error: string | null;
  onTogglePush: (value: boolean) => void;
  onTogglePreference: (category: NotificationCategory, value: boolean) => void;
  onOpenSystemSettings: () => void;
  testID?: string;
}

const UNAVAILABLE_MESSAGES: Record<PushUnavailableReason, string> = {
  web: 'Les notifications push ne sont pas disponibles dans le navigateur.',
  simulator:
    'Les notifications push nécessitent un vrai téléphone : elles ne fonctionnent pas dans un simulateur.',
  denied:
    'Les notifications sont refusées pour Crazer. Autorise-les dans les réglages du téléphone.',
  error: 'Impossible d’activer les notifications pour le moment. Vérifie ta connexion et réessaie.',
};

/** Presentational part of the "Notifications" section of the profile. */
export const NotificationSettingsView: React.FC<NotificationSettingsViewProps> = ({
  permission,
  pushEnabled,
  unavailableReason,
  preferences,
  isBusy,
  error,
  onTogglePush,
  onTogglePreference,
  onOpenSystemSettings,
  testID = 'notification-settings',
}) => {
  const blockedBySystem = permission === 'denied';
  const message = error ?? (unavailableReason ? UNAVAILABLE_MESSAGES[unavailableReason] : null);

  return (
    <View style={styles.container} testID={testID}>
      <SectionHeader title="Notifications" />
      <Toggle
        label="Notifications push"
        description="Reçois une alerte sur ce téléphone."
        value={pushEnabled}
        onValueChange={onTogglePush}
        disabled={isBusy || blockedBySystem}
        testID={`${testID}-push`}
      />
      <Toggle
        label="Amis"
        description="Demandes d’ami reçues et acceptées."
        value={preferences.friends}
        onValueChange={(value) => onTogglePreference('friends', value)}
        testID={`${testID}-friends`}
      />
      <Toggle
        label="Invitations aux sorties"
        description="Quand un ami t’invite à une sortie."
        value={preferences.outingInvites}
        onValueChange={(value) => onTogglePreference('outingInvites', value)}
        testID={`${testID}-outing-invites`}
      />
      <Toggle
        label="Changements dans les sorties"
        description="Réponses, jour choisi, programme modifié."
        value={preferences.outingUpdates}
        onValueChange={(value) => onTogglePreference('outingUpdates', value)}
        testID={`${testID}-outing-updates`}
      />
      {message ? (
        <InlineAlert
          tone={error ? 'error' : 'warning'}
          message={message}
          style={styles.alert}
          testID={`${testID}-alert`}
        />
      ) : null}
      {blockedBySystem ? (
        <Button
          title="Ouvrir les réglages"
          variant="outline"
          onPress={onOpenSystemSettings}
          style={styles.settingsButton}
          testID={`${testID}-open-settings`}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  alert: { marginTop: spacing.sm },
  settingsButton: { marginTop: spacing.sm },
});
