import React from 'react';
import { View } from 'react-native';
import { AppText } from '@/shared/components';
import { makeStyles, spacing, typography } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { UseGuestAnswerResult } from '../../hooks/useGuestAnswer';
import { ActivityResult } from '../../types/activities';
import { TicketPerson } from '../../types/creation';
import { OutingScheduling } from '../../types/scheduling';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { wishIllustration } from '../../utils/illustrationUtils';
import { ChoiceTileData, ChoiceTiles } from './ChoiceTiles';
import { GuestDays } from './GuestDays';
import { GuestNote } from './GuestNote';

export interface GuestTicketBodyProps {
  outing: OutingRow;
  organizer: TicketPerson | undefined;
  scheduling: OutingScheduling;
  wishes: ReadonlyArray<ActivityResult>;
  choice: UseGuestAnswerResult;
  now: Date;
  disabled: boolean;
}

/** What a guest reads on their ticket, with the days and the wishes to tick. */
export const GuestTicketBody: React.FC<GuestTicketBodyProps> = ({
  outing,
  organizer,
  scheduling,
  wishes,
  choice,
  now,
  disabled,
}) => {
  const styles = useStyles();

  const wishTiles = wishes.map(({ activity }): ChoiceTileData => ({
    id: activity.id,
    title: activity.title,
    detail: activity.note ?? undefined,
    accessibilityLabel: [activity.title, activity.note].filter(Boolean).join(', '),
    illustrations: [wishIllustration(activity.title, activity.place !== null)],
    isSelected: choice.selectedWishIds.includes(activity.id),
    onPress: () => choice.toggleWish(activity.id),
    testID: `guest-wish-${activity.id}`,
  }));

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <AppText variant="h1" style={styles.name} testID="hub-title">
          {outing.title}
        </AppText>
        <GuestNote note={outing.description} organizer={organizer} />
      </View>
      {outing.start_date ? (
        <View style={styles.section} testID="guest-date">
          <AppText weight="bold" style={styles.question}>
            C’est calé
          </AppText>
          <AppText weight="bold" style={styles.answer}>
            {formatOutingDate(outing.start_date, now)}
          </AppText>
        </View>
      ) : (
        <View style={styles.section}>
          <AppText weight="bold" style={styles.question}>
            Quand tu peux ?
          </AppText>
          {scheduling.days.length > 0 ? (
            <GuestDays
              outing={outing}
              scheduling={scheduling}
              choice={choice}
              disabled={disabled}
            />
          ) : (
            <AppText style={styles.empty}>On décidera ensemble</AppText>
          )}
        </View>
      )}
      <View style={styles.section}>
        <AppText weight="bold" style={styles.question}>
          Ça te dit ?
        </AppText>
        {wishTiles.length > 0 ? (
          <ChoiceTiles tiles={wishTiles} disabled={disabled} />
        ) : (
          <AppText style={styles.empty}>Toutes les idées sont bonnes</AppText>
        )}
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  answer: {
    color: colors.onPrimary,
    fontSize: typography.fontSizes.lg,
  },
  container: {
    gap: spacing.md,
  },
  empty: {
    color: colors.onPrimary,
  },
  name: {
    color: colors.onPrimary,
    fontSize: 28,
    lineHeight: 34,
  },
  question: {
    color: colors.onPrimary,
  },
  section: {
    gap: spacing.sm,
  },
}));
