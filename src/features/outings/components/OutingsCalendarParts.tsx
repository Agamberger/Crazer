import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import type { CalendarTouchableOpacityProps } from 'react-native-big-calendar';
import { AppText } from '@/shared/components';
import { ThemeColors, makeStyles, radii, typography } from '@/shared/theme';
import { OutingStatus } from '@/shared/types';
import { OutingCalendarEvent } from '../utils/calendarUtils';

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Color of an outing on the agenda, by status: done = muted, draft = secondary accent. */
export const outingStatusColor = (status: OutingStatus, colors: ThemeColors): string => {
  if (status === 'done') return colors.textMuted;
  if (status === 'draft') return colors.secondary;
  return colors.primary;
};

/** Narrow weekday letters (L M M J V S D), Monday first, as the header of the month view. */
export const WEEKDAY_LETTERS: ReadonlyArray<string> = Array.from({ length: 7 }, (_, i) =>
  // 1 January 2024 is a Monday.
  new Date(2024, 0, 1 + i).toLocaleDateString('fr-FR', { weekday: 'narrow' }).toUpperCase(),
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
}

/** Day number of a month cell: today is a filled circle, days of other months are muted. */
export const MonthDayNumber: React.FC<MonthDayNumberProps> = ({ date, shownMonth }) => {
  const styles = useStyles();
  const isToday = isSameDay(date, new Date());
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

export interface TimelineEventProps {
  event: OutingCalendarEvent;
  touchableProps: CalendarTouchableOpacityProps;
  /** Show the time range under the title (day view: wide enough). */
  showTime: boolean;
}

const formatTime = (date: Date): string =>
  date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** An outing in the day / week view: a rounded block with the title (and the time in day view). */
export const TimelineEvent: React.FC<TimelineEventProps> = ({
  event,
  touchableProps,
  showTime,
}) => {
  const styles = useStyles();
  return (
    <TouchableOpacity
      onPress={touchableProps.onPress}
      disabled={touchableProps.disabled}
      delayPressIn={touchableProps.delayPressIn}
      style={[touchableProps.style, styles.block]}
      accessibilityRole="button"
      accessibilityLabel={event.title}
    >
      <Text style={styles.blockTitle} numberOfLines={showTime ? 2 : 4}>
        {event.title}
      </Text>
      {showTime ? (
        <Text style={styles.blockTime}>
          {formatTime(event.start)} – {formatTime(event.end)}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  block: {
    overflow: 'hidden',
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  blockTime: {
    color: colors.onPrimary,
    fontSize: 10,
    opacity: 0.8,
    ...typography.weight.regular,
  },
  blockTitle: {
    color: colors.onPrimary,
    fontSize: 11,
    ...typography.weight.semibold,
  },
  day: {
    alignItems: 'center',
    borderRadius: radii.full,
    height: 26,
    justifyContent: 'center',
    width: 26,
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
    paddingVertical: 2,
  },
  dot: {
    borderRadius: radii.full,
    height: 6,
    width: 6,
  },
  dotTouch: {
    alignItems: 'center',
    height: 10,
    justifyContent: 'center',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
  },
  weekdays: {
    flexDirection: 'row',
    paddingBottom: 6,
  },
}));
