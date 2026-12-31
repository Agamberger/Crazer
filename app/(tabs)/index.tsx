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
  PendingInvitationsSection,
  useOutingMembers,
  useOutingsStore,
  useReceivedInvitations,
  useVisibleOutings,
} from '@/features/outings';
import { useUnreadCount } from '@/features/notifications';
import { spacing, useTheme } from '@/shared/theme';
import { OutingRow } from '@/shared/types';

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const outings = useVisibleOutings();
  const fetchOutings = useOutingsStore((state) => state.fetchOutings);
  const { invitations } = useReceivedInvitations();
  const unreadCount = useUnreadCount();

  useEffect(() => {
    fetchOutings();
  }, [fetchOutings]);

  const now = new Date();
  const featured = useMemo(() => getFeaturedOuting(outings, new Date()), [outings]);
  const members = useOutingMembers(featured);
  const steps = useOutingSteps(featured?.id ?? null);
  const progress = featured ? getOutingProgress(featured, steps, now) : null;
  const agenda = useMemo(
    () => getHomeAgenda(outings, new Date(), featured?.id),
    [outings, featured],
  );

  const openOuting = ({ id }: OutingRow) => {
    router.push({ pathname: '/outing/[id]', params: { id } });
  };
  const createOuting = () => router.push('/outing/create');

  const monthStat = getMonthStat(outings, now);
  const unplannedStat = getUnplannedStat(outings);
  const monthName = now.toLocaleDateString('fr-FR', { month: 'long' });

  const receivedInvitations = (
    <PendingInvitationsSection
      invitations={invitations}
      onOpenInvitation={({ outing }) => openOuting(outing)}
      style={styles.invitations}
    />
  );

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
        unreadCount={unreadCount}
        onPressNotifications={() => router.push('/notifications')}
      />
      {featured && progress ? (
        <>
          <HeroOutingCard
            outing={featured}
            progress={progress}
            members={members}
            now={now}
            onPress={() => openOuting(featured)}
          />
          {receivedInvitations}
        </>
      ) : (
        <>
          {receivedInvitations}
          <EmptyState
            icon="calendar-outline"
            title="Aucune sortie prévue"
            description="Lance une sortie et invite tes amis !"
            actionLabel="Organiser une sortie"
            onAction={createOuting}
            testID="home-empty"
          />
        </>
      )}
      <HomeAgendaSection
        entries={agenda}
        onOpenOuting={openOuting}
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
  /** Several tickets scroll from one edge of the screen to the other. */
  invitations: {
    marginHorizontal: -spacing.md,
    marginVertical: spacing.md,
  },
});
