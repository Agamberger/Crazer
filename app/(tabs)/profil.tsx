import React, { useEffect, useState } from 'react';
import { Button, Screen } from '@/shared/components';
import { useAuth } from '@/features/auth';
import { useGamificationStore } from '@/features/gamification';
import {
  useProfilStore,
  UserSearchModal,
  useFriends,
  ProfileHeaderCard,
  InterestsSection,
  BadgesSection,
  AppearanceSection,
} from '@/features/profil';
import { NotificationSettingsSection } from '@/features/notifications';
import { makeStyles, spacing } from '@/shared/theme';

export default function ProfilScreen() {
  const styles = useStyles();

  const { user: authUser, logout, isLoading } = useAuth();
  const mockUser = useProfilStore((state) => state.currentUser);
  const badges = useGamificationStore((state) => state.badges);
  const { friends, pendingRequests, fetchFriendsList } = useFriends();

  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);

  useEffect(() => {
    fetchFriendsList();
  }, [fetchFriendsList]);

  const displayName = authUser?.fullName || mockUser.name || 'Utilisateur';
  const displayEmail = authUser?.email || mockUser.email || '';
  const friendsCount = authUser ? friends.length : 0;
  const unlockedBadgesCount = badges.filter((b) => Boolean(b.unlockedAt)).length;

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Erreur capturée dans le store Zustand
    }
  };

  return (
    <Screen scrollable edges={['top', 'left', 'right']} contentStyle={styles.container}>
      <ProfileHeaderCard
        displayName={displayName}
        displayEmail={displayEmail}
        friendsCount={friendsCount}
        pendingRequestsCount={pendingRequests.length}
        unlockedBadgesCount={unlockedBadgesCount}
        totalBadgesCount={badges.length}
        onOpenFriendsSearch={() => setIsSearchModalVisible(true)}
      />

      <InterestsSection interests={mockUser.interests} />

      <BadgesSection badges={badges} />

      <AppearanceSection />

      <NotificationSettingsSection />

      <Button
        title="Se déconnecter"
        variant="outline"
        loading={isLoading}
        onPress={handleLogout}
        style={styles.logoutButton}
        testID="btn-logout"
      />

      <UserSearchModal
        visible={isSearchModalVisible}
        onClose={() => setIsSearchModalVisible(false)}
      />
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  container: {
    paddingTop: spacing.md,
  },
  logoutButton: {
    borderColor: colors.error,
    marginBottom: spacing.lg,
    marginTop: spacing.md,
  },
}));
