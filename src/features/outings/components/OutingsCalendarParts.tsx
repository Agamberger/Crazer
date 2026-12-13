import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import type { CalendarTouchableOpacityProps } from 'react-native-big-calendar';
import { AppText } from '@/shared/components';
import { ThemeColors, makeStyles, radii, spacing, typography } from '@/shared/theme';
import { OutingStatus } from '@/shared/types';
import { CalendarMode, OutingCalendarEvent, isSameDay } from '../utils/calendarUtils';

const DAY_BADGE_SIZE = 26;
const DAY_NUMBER_PADDING = 2;
const DOT_SIZE = 6;
const DOT_TOUCH_HEIGHT = 10;

const STATUS_COLOR: Record<OutingStatus, (colors: ThemeColors) => string> = {
  draft: (colors) => colors.secondary,
  planned: (colors) => colors.primary,
  ongoing: (colors) => colors.primary,
  done: (colors) => colors.textMuted,
  cancelled: (colors) => colors.textMuted,
};

/** Color of an outing on the agenda, by status: done = muted, draft = secondary accent. */
export const outingStatusColor = (status: OutingStatus, colors: ThemeColors): string =>
  STATUS_COLOR[status](colors);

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

/**
 * Builds the `renderEvent` callback of the calendar for a zoom level: dots in the month view,
 * titled blocks in the day / week views (with the time range in the day view).
 *
 * @param mode Zoom level of the calendar.
 * @param colors Colors of the active theme.
 * @returns A render function for one outing event.
 */
export const createEventRenderer = (
  mode: CalendarMode,
  colors: ThemeColors,
): ((
  event: OutingCalendarEvent,
  touchableProps: CalendarTouchableOpacityProps,
) => React.ReactElement) => {
  const renderMonthEvent = (
    event: OutingCalendarEvent,
    touchableProps: CalendarTouchableOpacityProps,
  ): React.ReactElement => (
    <MonthEventDot
      key={touchableProps.key}
      event={event}
      touchableProps={touchableProps}
      color={outingStatusColor(event.outing.status, colors)}
    />
  );
  const renderTimelineEvent = (
    event: OutingCalendarEvent,
    touchableProps: CalendarTouchableOpacityProps,
  ): React.ReactElement => (
    <TimelineEvent
      key={touchableProps.key}
      event={event}
      touchableProps={touchableProps}
      showTime={mode === 'day'}
    />
  );
  return mode === 'month' ? renderMonthEvent : renderTimelineEvent;
};

const useStyles = makeStyles(({ colors }) => ({
  block: {
    overflow: 'hidden',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  blockTime: {
    color: colors.onPrimary,
    fontSize: typography.fontSizes.xs,
    opacity: 0.8,
    ...typography.weight.regular,
  },
  blockTitle: {
    color: colors.onPrimary,
    fontSize: typography.fontSizes.xs,
    ...typography.weight.semibold,
  },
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
