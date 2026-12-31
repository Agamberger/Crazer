import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, IconButton, List, Screen } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { useFriends } from '@/features/profil';
import { useNotificationCenter } from '../hooks/useNotificationCenter';
import { AppNotification, NotificationEntry } from '../types';
import { NotificationRow } from './NotificationRow';

export interface NotificationCenterProps {
  onClose: () => void;
  /** Opens the screen a notification is about. */
  onOpen: (route: string) => void;
}

const entryKey = (entry: NotificationEntry): string =>
  entry.kind === 'title' ? entry.title : entry.notification.id;

/** Everything that happened: friends, invitations, and the outings the user goes to. */
export const NotificationCenter: React.FC<NotificationCenterProps> = ({ onClose, onOpen }) => {
  const { currentUserId, pendingRequests, fetchFriendsList, acceptFriendRequest } = useFriends();
  const { entries, isLoading, error, refresh } = useNotificationCenter(currentUserId || null);
  const now = new Date();

  useEffect(() => {
    void fetchFriendsList();
  }, [fetchFriendsList]);

  const acceptOf = ({ type, actor }: AppNotification) => {
    const friendshipId =
      type === 'friend_request'
        ? pendingRequests.find(({ id }) => id === actor?.id)?.friendshipId
        : undefined;
    return friendshipId ? () => void acceptFriendRequest(friendshipId) : undefined;
  };

  const renderEntry = ({ item }: { item: NotificationEntry }) => {
    if (item.kind === 'title') {
      return (
        <AppText variant="h3" style={styles.title}>
          {item.title}
        </AppText>
      );
    }
    const { notification, isNew } = item;
    return (
      <NotificationRow
        notification={notification}
        isNew={isNew}
        now={now}
        onPress={() => {
          if (notification.route) onOpen(notification.route);
        }}
        onAccept={acceptOf(notification)}
      />
    );
  };

  return (
    <Screen
      testID="notification-center"
      header={
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            accessibilityLabel="Retour"
            onPress={onClose}
            testID="btn-notifications-close"
          />
          <AppText variant="h1">Notifications</AppText>
        </View>
      }
    >
      <List
        data={entries}
        renderItem={renderEntry}
        keyExtractor={entryKey}
        loading={isLoading}
        refreshing={isLoading}
        onRefresh={refresh}
        error={error}
        gap="xs"
        contentContainerStyle={styles.list}
        empty={{
          icon: 'notifications-outline',
          title: 'Rien de neuf',
          description:
            'Les invitations, les réponses et les changements de tes sorties arrivent ici.',
        }}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  list: {
    paddingBottom: spacing.xl,
  },
  title: {
    marginTop: spacing.sm,
  },
});
