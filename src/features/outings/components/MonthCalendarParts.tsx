import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import type { CalendarTouchableOpacityProps } from 'react-native-big-calendar';
import { AppText } from '@/shared/components';
import { makeStyles, radii, spacing, typography } from '@/shared/theme';
import { OutingCalendarEvent, isSameDay } from '../utils/calendarUtils';

const DAY_BADGE_SIZE = 26;
const DAY_NUMBER_PADDING = 2;
const DOT_SIZE = 6;
const DOT_TOUCH_HEIGHT = 10;
const DAYS_IN_WEEK = 7;
const A_MONDAY = new Date(2024, 0, 1);

/** Narrow weekday letters (L M M J V S D), Monday first, as the header of the month view. */
export const WEEKDAY_LETTERS: ReadonlyArray<string> = Array.from({ length: DAYS_IN_WEEK }, (_, i) =>
  new Date(A_MONDAY.getFullYear(), A_MONDAY.getMonth(), A_MONDAY.getDate() + i)
    .toLocaleDateString('fr-FR', { weekday: 'narrow' })
    .toUpperCase(),
);

/** Month view header: the weekday letters, small and muted, with no grid lines. */
export const MonthWeekdaysHeader: React.FC = () => {
  const styles = useStyles();
  return (
    <View style={styles.weekdays}>
      {WEEKDAY_LETTERS.map((letter, index) => (
        <AppText
          key={index}
          variant="caption"
          color="muted"
          weight="semibold"
          style={styles.weekday}
        >
          {letter}
        </AppText>
      ))}
    </View>
  );
};

export interface MonthDayNumberProps {
  date: Date;
  /** Month shown by the calendar: the days around it are muted. */
  shownMonth: Date;
  /** The current day, highlighted. */
  today: Date;
}

/** Day number of a month cell: today is a filled circle, days of other months are muted. */
export const MonthDayNumber: React.FC<MonthDayNumberProps> = ({ date, shownMonth, today }) => {
  const styles = useStyles();
  const isToday = isSameDay(date, today);
  const isOtherMonth = date.getMonth() !== shownMonth.getMonth();
  return (
    <View style={styles.dayWrap}>
      <View style={[styles.day, isToday && styles.dayToday]}>
        <Text
          style={[
            styles.dayText,
            isOtherMonth && styles.dayTextMuted,
            isToday && styles.dayTextToday,
          ]}
        >
          {date.getDate()}
        </Text>
      </View>
    </View>
  );
};

export interface MonthEventDotProps {
  event: OutingCalendarEvent;
  touchableProps: CalendarTouchableOpacityProps;
  color: string;
}

/** An outing in a month cell: a small dot (the cells are too narrow for a readable title). */
export const MonthEventDot: React.FC<MonthEventDotProps> = ({ event, touchableProps, color }) => {
  const styles = useStyles();
  return (
    <TouchableOpacity
      onPress={touchableProps.onPress}
      disabled={touchableProps.disabled}
      delayPressIn={touchableProps.delayPressIn}
      style={styles.dotTouch}
      accessibilityRole="button"
      accessibilityLabel={event.title}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  day: {
    alignItems: 'center',
    borderRadius: radii.full,
    height: DAY_BADGE_SIZE,
    justifyContent: 'center',
    width: DAY_BADGE_SIZE,
  },
  dayToday: {
    backgroundColor: colors.primary,
  },
  dayText: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.xs,
    ...typography.weight.medium,
  },
  dayTextMuted: {
    color: colors.textMuted,
  },
  dayTextToday: {
    color: colors.onPrimary,
    ...typography.weight.bold,
  },
  dayWrap: {
    alignItems: 'center',
    paddingVertical: DAY_NUMBER_PADDING,
  },
  dot: {
    borderRadius: radii.full,
    height: DOT_SIZE,
    width: DOT_SIZE,
  },
  dotTouch: {
    alignItems: 'center',
    height: DOT_TOUCH_HEIGHT,
    justifyContent: 'center',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
  },
  weekdays: {
    flexDirection: 'row',
    paddingBottom: spacing.xs,
  },
}));
