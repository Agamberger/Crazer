import React from 'react';
import { View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, mix, spacing, typography } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { UseGuestAnswerResult } from '../../hooks/useGuestAnswer';
import { ActivityResult } from '../../types/activities';
import { TicketPerson } from '../../types/creation';
import { OutingScheduling } from '../../types/scheduling';
import { memberSlotsByDay } from '../../utils/availabilityUtils';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { faceColor, MOMENT_ILLUSTRATIONS, wishIllustration } from '../../utils/illustrationUtils';
import { formatMoments, momentsOfSlots } from '../../utils/momentUtils';
import { formatLongDay, formatShortDay } from '../../utils/proposalCalendarUtils';
import { ChoiceTileData, ChoiceTiles } from './ChoiceTiles';

export interface GuestTicketBodyProps {
  outing: OutingRow;
  organizer: TicketPerson | undefined;
  scheduling: OutingScheduling;
  wishes: ReadonlyArray<ActivityResult>;
  choice: UseGuestAnswerResult;
  disabled: boolean;
}

/** What a guest reads on their ticket, with the days and the wishes to tick. */
export const GuestTicketBody: React.FC<GuestTicketBodyProps> = ({
  outing,
  organizer,
  scheduling,
  wishes,
  choice,
  disabled,
}) => {
  const styles = useStyles();
  const organizerSlots = memberSlotsByDay(scheduling.availabilities, outing.created_by);
  const note = outing.description?.trim();

  const dayTiles = [...scheduling.days].sort().map((day): ChoiceTileData => {
    const slots = organizerSlots[day];
    const moments = slots ? momentsOfSlots(slots) : [];
    const detail = slots ? formatMoments(moments) : undefined;
    return {
      id: day,
      title: formatShortDay(day),
      detail,
      accessibilityLabel: [formatLongDay(day), detail?.toLowerCase()].filter(Boolean).join(', '),
      illustrations: slots
        ? moments.map((moment) => MOMENT_ILLUSTRATIONS[moment])
        : [{ icon: 'calendar', color: ILLUSTRATION_COLORS.paper }],
      isSelected: choice.selectedDays.includes(day),
      onPress: () => choice.toggleDay(day),
      testID: `guest-day-${day}`,
    };
  });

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
        {note ? (
          <View style={styles.note}>
            {organizer ? (
              <Avatar
                name={organizer.name}
                imageUrl={organizer.avatarUrl}
                size={34}
                tint={faceColor(organizer.id)}
              />
            ) : null}
            <AppText weight="semibold" style={styles.bubble} testID="guest-note">
              {note}
            </AppText>
          </View>
        ) : null}
      </View>
      {outing.start_date ? (
        <View style={styles.section} testID="guest-date">
          <AppText weight="bold" style={styles.question}>
            C’est calé
          </AppText>
          <AppText weight="bold" style={styles.answer}>
            {formatOutingDate(outing.start_date)}
          </AppText>
        </View>
      ) : (
        <View style={styles.section}>
          <AppText weight="bold" style={styles.question}>
            Quand tu peux ?
          </AppText>
          {dayTiles.length > 0 ? (
            <ChoiceTiles tiles={dayTiles} disabled={disabled} />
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

const BUBBLE_LIGHTNESS = 0.45;

const useStyles = makeStyles(({ colors }) => ({
  answer: {
    color: colors.onPrimary,
    fontSize: typography.fontSizes.lg,
  },
  bubble: {
    backgroundColor: mix(colors.primary, ILLUSTRATION_COLORS.paper, BUBBLE_LIGHTNESS),
    borderRadius: 16,
    borderTopLeftRadius: 4,
    color: ILLUSTRATION_COLORS.ink,
    flexShrink: 1,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.sm,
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
  note: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  question: {
    color: colors.onPrimary,
  },
  section: {
    gap: spacing.sm,
  },
}));
