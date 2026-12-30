import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppText } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, typography } from '@/shared/theme';
import { DayMoment, OutingWish } from '../../types/creation';
import { DayKey } from '../../types/scheduling';
import { dayKeyToDate } from '../../utils/availabilityUtils';
import { wishIllustration } from '../../utils/illustrationUtils';
import { CARD_HEIGHT, CARD_WIDTH } from '../../utils/sendingPlan';
import { DashedLine } from '../ticket/DashedLine';
import { SkyFill } from '../ticket/SkyFill';

const MAX_TOKENS = 3;
const TOKEN_SIZE = 20;
const NOTCH_SIZE = 12;

/** What every small ticket carries. */
export interface SendingCardContent {
  days: ReadonlyArray<DayKey>;
  momentsByDay: Readonly<Record<DayKey, DayMoment[]>>;
  wishes: ReadonlyArray<OutingWish>;
}

export interface SendingCardProps {
  /** Small first line (« Pour »). */
  prefix: string;
  name: string;
  content: SendingCardContent;
}

/** Small ticket of the sending animation, with the first days and wishes of the outing. */
export const SendingCard: React.FC<SendingCardProps> = ({ prefix, name, content }) => {
  const styles = useStyles();
  const { days, momentsByDay, wishes } = content;
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <AppText weight="semibold" style={styles.small}>
          {prefix}
        </AppText>
        <AppText style={styles.name} numberOfLines={1}>
          {name}
        </AppText>
      </View>
      <View style={[styles.notch, styles.notchLeft]} />
      <View style={[styles.notch, styles.notchRight]} />
      <DashedLine
        color={styles.name.color}
        orientation="horizontal"
        count={7}
        style={styles.perforation}
      />
      {days.length === 0 && wishes.length === 0 ? (
        <AppText weight="semibold" style={styles.small}>
          À décider ensemble
        </AppText>
      ) : null}
      <View style={styles.tokens}>
        {days.slice(0, MAX_TOKENS).map((day) => (
          <View key={day} style={styles.day}>
            <SkyFill moments={momentsByDay[day] ?? []} />
            <View style={styles.dayDisc}>
              <AppText weight="bold" style={styles.dayNumber}>
                {dayKeyToDate(day).getDate()}
              </AppText>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.tokens}>
        {wishes.slice(0, MAX_TOKENS).map(({ title, placeId }) => {
          const { icon, color } = wishIllustration(title, placeId !== null);
          return (
            <View key={title} style={[styles.wish, { backgroundColor: color }]}>
              <Ionicons name={icon} size={12} color={ILLUSTRATION_COLORS.ink} />
            </View>
          );
        })}
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  card: {
    backgroundColor: colors.primary,
    borderColor: colors.background,
    borderRadius: 15,
    borderWidth: 2,
    gap: 4,
    height: CARD_HEIGHT,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingTop: 8,
    width: CARD_WIDTH,
  },
  day: {
    alignItems: 'center',
    borderRadius: 6,
    height: TOKEN_SIZE,
    justifyContent: 'center',
    overflow: 'hidden',
    width: TOKEN_SIZE,
  },
  dayDisc: {
    alignItems: 'center',
    backgroundColor: ILLUSTRATION_COLORS.ink,
    borderRadius: 8,
    height: 15,
    justifyContent: 'center',
    width: 15,
  },
  dayNumber: {
    color: ILLUSTRATION_COLORS.paper,
    fontSize: 9,
    lineHeight: 12,
  },
  heading: {
    height: 38,
  },
  name: {
    color: colors.onPrimary,
    fontSize: 19,
    lineHeight: 23,
    ...typography.heading,
  },
  notch: {
    backgroundColor: colors.background,
    borderRadius: NOTCH_SIZE / 2,
    height: NOTCH_SIZE,
    position: 'absolute',
    top: 46,
    width: NOTCH_SIZE,
  },
  notchLeft: {
    left: -NOTCH_SIZE / 2 - 1,
  },
  notchRight: {
    right: -NOTCH_SIZE / 2 - 1,
  },
  perforation: {
    marginBottom: 6,
    marginHorizontal: 4,
  },
  small: {
    color: colors.onPrimary,
    fontSize: 11,
    lineHeight: 14,
  },
  tokens: {
    flexDirection: 'row',
    gap: 4,
  },
  wish: {
    alignItems: 'center',
    borderRadius: TOKEN_SIZE / 2,
    height: TOKEN_SIZE,
    justifyContent: 'center',
    width: TOKEN_SIZE,
  },
}));
