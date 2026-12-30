import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import { ILLUSTRATION_COLORS, makeStyles, opacity } from '@/shared/theme';
import { DayMoment } from '../../types/creation';
import { DayKey } from '../../types/scheduling';
import { dayKeyToDate } from '../../utils/availabilityUtils';
import { formatMoments } from '../../utils/momentUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { SkyFill } from '../ticket/SkyFill';

export interface DayCellProps {
  day: DayKey;
  /** Moments proposed that day; `undefined` when the day is not proposed. */
  moments?: DayMoment[];
  isToday: boolean;
  isPast: boolean;
  /** Its moments are open under the week. */
  isActive: boolean;
  onPress: () => void;
}

/** A day of the calendar: once proposed, it takes the colors of its sky. */
export const DayCell: React.FC<DayCellProps> = ({
  day,
  moments,
  isToday,
  isPast,
  isActive,
  onPress,
}) => {
  const styles = useStyles();
  const isSelected = moments !== undefined;
  const scale = usePop(isSelected);
  const label = formatLongDay(day);
  return (
    <TouchableOpacity
      style={styles.cell}
      onPress={onPress}
      disabled={isPast}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={moments ? `${label}, ${formatMoments(moments).toLowerCase()}` : label}
      accessibilityState={{ selected: isSelected, disabled: isPast, expanded: isActive }}
      testID={`day-${day}`}
    >
      <Animated.View
        style={[
          styles.tile,
          isToday && !isSelected && styles.today,
          isActive && styles.active,
          { transform: [{ scale }] },
        ]}
      >
        {moments ? <SkyFill moments={moments} /> : null}
        <View style={[styles.disc, isSelected && styles.discSelected]}>
          <AppText
            weight="bold"
            style={[isSelected && styles.numberSelected, isPast && styles.numberPast]}
          >
            {dayKeyToDate(day).getDate()}
          </AppText>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  active: {
    borderColor: colors.textPrimary,
    borderWidth: 2.5,
  },
  cell: {
    flex: 1,
    height: 46,
    paddingHorizontal: 3,
    paddingVertical: 2,
  },
  disc: {
    alignItems: 'center',
    borderRadius: 14,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  discSelected: {
    backgroundColor: ILLUSTRATION_COLORS.ink,
  },
  numberPast: {
    color: colors.textMuted,
    opacity: opacity.disabled,
  },
  numberSelected: {
    color: ILLUSTRATION_COLORS.paper,
  },
  tile: {
    alignItems: 'center',
    borderColor: colors.transparent,
    borderRadius: 13,
    borderWidth: 1.5,
    flex: 1,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  today: {
    borderColor: colors.primaryText,
  },
}));
