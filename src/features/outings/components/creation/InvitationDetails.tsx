import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, radii, spacing, typography } from '@/shared/theme';
import { OutingWish, ProposedTime, TicketPerson } from '../../types/creation';
import {
  faceColor,
  MOMENT_ILLUSTRATIONS,
  NOW_ILLUSTRATION,
  wishIllustration,
} from '../../utils/illustrationUtils';
import { summarizeFirstNames } from '../../utils/inviteeUtils';
import { DAY_MOMENTS, formatMoments } from '../../utils/momentUtils';
import { formatShortDay } from '../../utils/proposalCalendarUtils';
import { SkyFill } from '../ticket/SkyFill';

const FACE_SIZE = 38;
const MAX_FACES = 5;
const SKY_SIZE = 34;

/** Faces of the guests, then their first names. */
export const InvitationPeople: React.FC<{ people: ReadonlyArray<TicketPerson> }> = ({ people }) => {
  const styles = useStyles();
  const hidden = people.length - MAX_FACES;
  return (
    <View style={styles.people}>
      <View style={styles.faces}>
        {people.slice(0, MAX_FACES).map(({ id, name, avatarUrl }) => (
          <View key={id} style={styles.ring}>
            <Avatar name={name} imageUrl={avatarUrl} size={FACE_SIZE} tint={faceColor(id)} />
          </View>
        ))}
        {hidden > 0 ? (
          <View style={[styles.ring, styles.more]}>
            <AppText weight="bold" style={styles.moreText}>
              +{hidden}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText weight="bold" style={styles.names} testID="invitation-recipients">
        {summarizeFirstNames(people)}
      </AppText>
    </View>
  );
};

/** One dark pill per proposed day, with its sky and its moments; a single one for right away. */
export const InvitationDays: React.FC<{ time: ProposedTime }> = ({
  time: { days, momentsByDay, isNow },
}) => {
  const styles = useStyles();
  return (
    <View style={styles.pills}>
      {days.map((day) => {
        const moments = momentsByDay[day] ?? [];
        const firstMoment = DAY_MOMENTS.find(({ value }) => moments.includes(value));
        const drawing = isNow
          ? NOW_ILLUSTRATION
          : firstMoment && MOMENT_ILLUSTRATIONS[firstMoment.value];
        return (
          <View key={day} style={styles.day}>
            <View style={styles.sky}>
              <SkyFill moments={moments} />
              {drawing ? (
                <Ionicons name={drawing.icon} size={18} color={ILLUSTRATION_COLORS.ink} />
              ) : null}
            </View>
            <View>
              <AppText weight="bold" style={styles.dayName}>
                {isNow ? 'Maintenant' : formatShortDay(day)}
              </AppText>
              <AppText style={styles.dayMoments}>
                {isNow ? formatShortDay(day) : formatMoments(moments)}
              </AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
};

/** One pill per wish, in its own color. */
export const InvitationWishes: React.FC<{ wishes: ReadonlyArray<OutingWish> }> = ({ wishes }) => {
  const styles = useStyles();
  return (
    <View style={styles.pills}>
      {wishes.map(({ title, placeId }) => {
        const { icon, color } = wishIllustration(title, placeId !== null);
        return (
          <View key={title} style={[styles.wish, { backgroundColor: color }]}>
            <Ionicons name={icon} size={16} color={ILLUSTRATION_COLORS.ink} />
            <AppText weight="bold" style={styles.wishTitle} numberOfLines={1}>
              {title}
            </AppText>
          </View>
        );
      })}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  day: {
    alignItems: 'center',
    backgroundColor: ILLUSTRATION_COLORS.ink,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingLeft: 6,
    paddingRight: spacing.sm + spacing.xs,
    paddingVertical: 6,
  },
  dayMoments: {
    color: ILLUSTRATION_COLORS.paper,
    fontSize: typography.fontSizes.xs,
    lineHeight: 16,
  },
  dayName: {
    color: ILLUSTRATION_COLORS.paper,
    fontSize: typography.fontSizes.sm,
    lineHeight: 18,
  },
  faces: {
    flexDirection: 'row',
    paddingRight: 8,
  },
  more: {
    alignItems: 'center',
    backgroundColor: ILLUSTRATION_COLORS.ink,
    height: FACE_SIZE + 4,
    justifyContent: 'center',
    width: FACE_SIZE + 4,
  },
  moreText: {
    color: ILLUSTRATION_COLORS.paper,
    fontSize: typography.fontSizes.sm,
  },
  names: {
    color: colors.onPrimary,
    flexShrink: 1,
  },
  people: {
    alignItems: 'center',
    columnGap: spacing.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.xs,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  ring: {
    borderColor: colors.primary,
    borderRadius: radii.full,
    borderWidth: 2,
    marginRight: -8,
  },
  sky: {
    alignItems: 'center',
    borderRadius: radii.sm,
    height: SKY_SIZE,
    justifyContent: 'center',
    overflow: 'hidden',
    width: SKY_SIZE,
  },
  wish: {
    alignItems: 'center',
    borderColor: ILLUSTRATION_COLORS.ink,
    borderRadius: radii.full,
    borderWidth: 2,
    flexDirection: 'row',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: 6,
  },
  wishTitle: {
    color: ILLUSTRATION_COLORS.ink,
    flexShrink: 1,
    fontSize: typography.fontSizes.sm,
  },
}));
