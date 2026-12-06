import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { UNDATED_OUTING_LABEL } from '@/shared/constants/outings';
import { OutingMember } from '@/features/outings/types/scheduling';
import { makeStyles, opacity, radii, spacing, typography } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { OutingProgress } from '../utils/homeDashboardUtils';
import { formatClock, formatRelativeDay, isBeforeToday } from '../utils/homeDashboardUtils';
import { AvatarStack } from './AvatarStack';

export interface HeroOutingCardProps {
  outing: OutingRow;
  progress: OutingProgress;
  members: OutingMember[];
  now?: Date;
  onPress: () => void;
}

/** « sam. 25 oct. · 18h » */
const formatWhen = (value: string): string => {
  const date = new Date(value);
  const day = date.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return `${day} · ${formatClock(date)}`;
};

/**
 * The outing put forward at the top of the home: « EN COURS » with the step happening now
 * (« Étape 2 sur 4 », « Bowling · jusqu'à 21h30 »), or « PROCHAINE » with its date.
 */
export const HeroOutingCard: React.FC<HeroOutingCardProps> = ({
  outing,
  progress,
  members,
  now = new Date(),
  onPress,
}) => {
  const styles = useStyles();
  const { isLive, step, stepIsCurrent, endsAt, stepNumber, stepCount } = progress;
  const isPast = !isLive && isBeforeToday(outing.start_date, now);
  const statusLabel = isLive ? 'EN COURS' : isPast ? 'PASSÉE' : 'PROCHAINE';
  const statusA11y = isLive ? 'En cours' : isPast ? 'Sortie passée' : 'Prochaine sortie';

  const topRight = isLive
    ? stepCount > 0 && stepNumber > 0
      ? `Étape ${stepNumber} sur ${stepCount}`
      : null
    : outing.start_date
      ? formatRelativeDay(outing.start_date, now)
      : UNDATED_OUTING_LABEL;

  let caption: string | null = null;
  let detail: string | null = null;
  if (isLive && step) {
    caption = stepIsCurrent ? 'Maintenant' : 'Ensuite';
    detail =
      stepIsCurrent && endsAt ? `${step.title} · jusqu'à ${formatClock(endsAt)}` : step.title;
  } else if (!isLive && outing.start_date) {
    caption = 'Quand';
    detail = formatWhen(outing.start_date);
  }

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={`${statusA11y} : ${outing.title}`}
      testID="home-hero"
    >
      <View style={styles.top}>
        <View style={styles.status}>
          {isLive ? <View style={styles.dot} /> : null}
          <Text style={styles.statusText} testID="home-hero-status">
            {statusLabel}
          </Text>
        </View>
        {topRight ? (
          <Text style={styles.topRight} testID="home-hero-top-right">
            {topRight}
          </Text>
        ) : null}
      </View>
      <Text style={styles.title} numberOfLines={2} testID="home-hero-title">
        {outing.title}
      </Text>
      <View style={styles.bottom}>
        <View style={styles.detail}>
          {caption && detail ? (
            <>
              <Text style={styles.caption}>{caption}</Text>
              <Text style={styles.detailText} numberOfLines={2} testID="home-hero-detail">
                {detail}
              </Text>
            </>
          ) : null}
        </View>
        <AvatarStack members={members} testID="home-hero-participants" />
      </View>
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  bottom: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  caption: {
    color: colors.onSecondary,
    fontSize: typography.fontSizes.xs,
    opacity: 0.8,
    ...typography.weight.regular,
  },
  card: {
    backgroundColor: colors.secondary,
    borderRadius: radii.xxl,
    marginBottom: spacing.md,
    padding: spacing.lg - spacing.xs,
  },
  detail: {
    flex: 1,
    marginRight: spacing.sm,
  },
  detailText: {
    color: colors.onSecondary,
    fontSize: typography.fontSizes.md,
    ...typography.weight.bold,
  },
  dot: {
    backgroundColor: colors.onSecondary,
    borderRadius: radii.full,
    height: spacing.sm,
    marginRight: spacing.sm - 2,
    width: spacing.sm,
  },
  status: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  statusText: {
    color: colors.onSecondary,
    fontSize: typography.fontSizes.xs,
    letterSpacing: 1,
    ...typography.weight.bold,
  },
  title: {
    color: colors.onSecondary,
    fontSize: typography.fontSizes.xxl,
    marginTop: spacing.sm,
    ...typography.heading,
  },
  top: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topRight: {
    color: colors.onSecondary,
    fontSize: typography.fontSizes.sm,
    ...typography.weight.semibold,
  },
}));
