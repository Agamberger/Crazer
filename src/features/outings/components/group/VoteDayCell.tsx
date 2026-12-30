import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import { ILLUSTRATION_COLORS, makeStyles, opacity } from '@/shared/theme';
import { MomentVote } from '../../types/groupTicket';
import { DayKey } from '../../types/scheduling';
import { dayKeyToDate } from '../../utils/availabilityUtils';
import { MOMENT_ILLUSTRATIONS } from '../../utils/illustrationUtils';
import { momentName } from '../../utils/momentUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { DayPosition } from '../scheduling/WeekCalendar';
import { LeaderBadge } from './LeaderBadge';

export interface VoteDayCellProps extends DayPosition {
  day: DayKey;
  /** Moments of that day somebody can, in order. */
  votes: ReadonlyArray<MomentVote>;
  /** One of them is mine, or the one being kept. */
  isMarked: boolean;
  /** One of them is ahead of all the others. */
  isLeading: boolean;
  onPress: () => void;
}

const VoteCount: React.FC<{ vote: MomentVote }> = ({ vote }) => {
  const styles = useStyles();
  const { icon, color } = MOMENT_ILLUSTRATIONS[vote.moment];
  const scale = usePop(true, { onMount: true });
  return (
    <View style={[styles.vote, { backgroundColor: color }]}>
      <Ionicons name={icon} size={14} color={ILLUSTRATION_COLORS.ink} />
      <Animated.View style={{ transform: [{ scale }] }}>
        <AppText weight="bold" style={styles.count}>
          {vote.voters.length}
        </AppText>
      </Animated.View>
    </View>
  );
};

/** A day of the calendar of the group: under its number, how many people can at each moment. */
export const VoteDayCell: React.FC<VoteDayCellProps> = ({
  day,
  votes,
  isMarked,
  isLeading,
  isToday,
  isPast,
  isActive,
  onPress,
}) => {
  const styles = useStyles();
  const hasVotes = votes.length > 0;
  const counts = votes.map(({ moment, voters }) => `${momentName(moment)} ${voters.length}`);
  const label = [formatLongDay(day), ...counts, isLeading ? 'en tête' : ''].filter(Boolean);
  return (
    <TouchableOpacity
      style={styles.cell}
      onPress={onPress}
      disabled={isPast}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={label.join(', ')}
      accessibilityState={{ selected: isMarked, disabled: isPast, expanded: isActive }}
      testID={`vote-day-${day}`}
    >
      <View style={[styles.ring, isMarked && styles.ringMarked]}>
        <View style={[styles.tile, isActive && !hasVotes && styles.active]}>
          <View
            style={[
              styles.top,
              hasVotes && { backgroundColor: MOMENT_ILLUSTRATIONS[votes[0].moment].color },
            ]}
          >
            <AppText
              weight="bold"
              style={[
                styles.number,
                hasVotes && styles.numberVoted,
                isPast && styles.numberPast,
                isActive && styles.numberActive,
              ]}
            >
              {dayKeyToDate(day).getDate()}
            </AppText>
            {isToday && !hasVotes ? <View style={styles.today} /> : null}
          </View>
          {votes.map((vote) => (
            <VoteCount key={`${vote.moment}-${vote.voters.length}`} vote={vote} />
          ))}
        </View>
      </View>
      {isLeading ? <LeaderBadge style={styles.leader} /> : null}
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  active: {
    backgroundColor: colors.surface,
  },
  cell: {
    flex: 1,
    minHeight: 46,
    padding: 1,
  },
  count: {
    color: ILLUSTRATION_COLORS.ink,
    fontSize: 15,
    lineHeight: 18,
  },
  leader: {
    right: -5,
    top: -6,
  },
  number: {
    fontSize: 17,
    lineHeight: 20,
  },
  numberActive: {
    textDecorationLine: 'underline',
  },
  numberPast: {
    color: colors.textMuted,
    opacity: opacity.disabled,
  },
  numberVoted: {
    color: ILLUSTRATION_COLORS.ink,
  },
  ring: {
    borderColor: colors.transparent,
    borderRadius: 15,
    borderWidth: 2.5,
    padding: 1.5,
  },
  ringMarked: {
    borderColor: colors.primaryText,
  },
  tile: {
    borderRadius: 11,
    overflow: 'hidden',
  },
  today: {
    backgroundColor: colors.textPrimary,
    borderRadius: 3,
    bottom: 1,
    height: 6,
    position: 'absolute',
    width: 6,
  },
  top: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
  },
  vote: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 3,
    height: 22,
    justifyContent: 'center',
  },
}));
