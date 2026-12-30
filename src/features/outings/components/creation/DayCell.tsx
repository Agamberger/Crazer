import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, opacity } from '@/shared/theme';
import { useHop } from '../../hooks/useHop';
import { DayMoment } from '../../types/creation';
import { DayKey } from '../../types/scheduling';
import { dayKeyToDate } from '../../utils/availabilityUtils';
import { MOMENT_ILLUSTRATIONS } from '../../utils/illustrationUtils';
import { DAY_MOMENTS, formatMoments } from '../../utils/momentUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { SkyFill } from '../ticket/SkyFill';
import { Sparks } from './Sparks';

const MOMENT_ICON_SIZE = 14;

export interface DayCellProps {
  day: DayKey;
  /** Moments proposed that day; `undefined` when the day is not proposed. */
  moments?: DayMoment[];
  isToday: boolean;
  isPast: boolean;
  /** Its moments are open under the week. */
  isActive: boolean;
  onPress: () => void;
  cellRef?: (view: React.ComponentRef<typeof View> | null) => void;
}

/** A day of the calendar: once proposed, it takes the colors of its sky. */
export const DayCell: React.FC<DayCellProps> = ({
  day,
  moments,
  isToday,
  isPast,
  isActive,
  onPress,
  cellRef,
}) => {
  const styles = useStyles();
  const isSelected = moments !== undefined;
  const hop = useHop(isSelected);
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
      {isSelected ? <Sparks clock={hop.clock} /> : null}
      <Animated.View
        ref={cellRef}
        style={[styles.tile, isActive && styles.active, { transform: hop.transform }]}
      >
        {moments ? <SkyFill moments={moments} /> : null}
        <AppText
          weight="bold"
          style={[styles.number, isSelected && styles.numberSelected, isPast && styles.numberPast]}
        >
          {dayKeyToDate(day).getDate()}
        </AppText>
        {moments ? (
          <View style={styles.moments}>
            {DAY_MOMENTS.filter(({ value }) => moments.includes(value)).map(({ value }) => (
              <Ionicons
                key={value}
                name={MOMENT_ILLUSTRATIONS[value].icon}
                size={MOMENT_ICON_SIZE}
                color={ILLUSTRATION_COLORS.ink}
              />
            ))}
          </View>
        ) : null}
        {isToday && !isSelected ? <View style={styles.today} /> : null}
      </Animated.View>
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  active: {
    backgroundColor: colors.surface,
    borderColor: colors.textPrimary,
  },
  cell: {
    flex: 1,
    height: 54,
    padding: 2,
  },
  moments: {
    flexDirection: 'row',
    gap: 1,
  },
  number: {
    fontSize: 17,
    lineHeight: 20,
  },
  numberPast: {
    color: colors.textMuted,
    opacity: opacity.disabled,
  },
  numberSelected: {
    color: ILLUSTRATION_COLORS.ink,
  },
  tile: {
    alignItems: 'center',
    borderColor: colors.transparent,
    borderRadius: 15,
    borderWidth: 2.5,
    flex: 1,
    gap: 2,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  today: {
    backgroundColor: colors.textPrimary,
    borderRadius: 3,
    bottom: 3,
    height: 6,
    position: 'absolute',
    width: 6,
  },
}));
