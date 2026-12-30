import React, { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, EmptyState, Screen } from '@/shared/components';
import { getFirstName } from '@/shared/utils/nameUtils';
import { useAuth } from '@/features/auth';
import {
  formatLongDate,
  getFeaturedOuting,
  getHomeAgenda,
  getMonthStat,
  getOutingProgress,
  getUnplannedStat,
  HeroOutingCard,
  HomeAgendaSection,
  HomeHeader,
  HomeStatsRow,
  StatCard,
  useOutingSteps,
} from '@/features/home';
import {
  OutingInvitation,
  useOutingMembers,
  useOutingSchedulingStore,
  useOutingsStore,
  useVisibleOutings,
} from '@/features/outings';
import { useFriends } from '@/features/profil';
import { spacing, useTheme } from '@/shared/theme';
import { OutingRow } from '@/shared/types';

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const outings = useVisibleOutings();
  const fetchOutings = useOutingsStore((state) => state.fetchOutings);
  const invitations = useOutingSchedulingStore((state) => state.invitations);
  const fetchInvitations = useOutingSchedulingStore((state) => state.fetchInvitations);
  const { pendingRequests, fetchFriendsList } = useFriends();

  useEffect(() => {
    fetchOutings();
  }, [fetchOutings]);

  useEffect(() => {
    if (user) fetchFriendsList();
  }, [user, fetchFriendsList]);

  useEffect(() => {
    if (user?.id) fetchInvitations(user.id);
  }, [user?.id, fetchInvitations]);

  const now = new Date();
  const featured = useMemo(() => getFeaturedOuting(outings, new Date()), [outings]);
  const members = useOutingMembers(featured);
  const steps = useOutingSteps(featured?.id ?? null);
  const progress = featured ? getOutingProgress(featured, steps, now) : null;
  const agenda = useMemo(
    () => getHomeAgenda(outings, invitations, new Date(), featured?.id),
    [outings, invitations, featured],
  );

  const openOuting = (outing: OutingRow) => {
    router.push({ pathname: '/outing/[id]', params: { id: outing.id } });
  };
  const openInvitation = (invitation: OutingInvitation) => {
    router.push({ pathname: '/outing/[id]', params: { id: invitation.outing.id } });
  };
  const createOuting = () => router.push('/outing/create');

  // Invitations and friend requests are answered from the Sorties tab.
  const notificationCount = invitations.length + pendingRequests.length;
  const monthStat = getMonthStat(outings, now);
  const unplannedStat = getUnplannedStat(outings);
  const monthName = now.toLocaleDateString('fr-FR', { month: 'long' });

  return (
    <Screen
      scrollable
      edges={['top', 'left', 'right']}
      contentStyle={styles.container}
      testID="home-screen"
    >
      <HomeHeader
        dateLabel={formatLongDate(now)}
        firstName={getFirstName(user?.fullName, user?.email)}
        notificationCount={notificationCount}
        onPressNotifications={() => router.push('/(tabs)/sorties')}
      />
      {featured && progress ? (
        <HeroOutingCard
          outing={featured}
          progress={progress}
          members={members}
          now={now}
          onPress={() => openOuting(featured)}
        />
      ) : (
        <EmptyState
          icon="calendar-outline"
          title="Aucune sortie prévue"
          description="Lance une sortie et invite tes amis !"
          actionLabel="Organiser une sortie"
          onAction={createOuting}
          testID="home-empty"
        />
      )}
      {outings.length > 0 ? (
        <HomeStatsRow>
          <StatCard
            testID="home-stat-month"
            label={`Sorties · ${monthName}`}
            stat={monthStat}
            unit="faites"
            barColor={colors.primary}
          />
          <StatCard
            testID="home-stat-unplanned"
            label="Sans date · à planifier"
            stat={unplannedStat}
            unit="sorties"
            barColor={colors.secondary}
          />
        </HomeStatsRow>
      ) : null}
      <HomeAgendaSection
        entries={agenda}
        onOpenOuting={openOuting}
        onOpenInvitation={openInvitation}
        onSeeAll={() => router.push('/(tabs)/sorties')}
      />
      {featured ? (
        <Button
          title="+ Organiser une sortie"
          variant="outline"
          onPress={createOuting}
          style={styles.create}
          testID="home-create-outing"
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
  },
  create: {
    marginTop: spacing.md,
  },
});
