import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import type { CalendarTouchableOpacityProps } from 'react-native-big-calendar';
import { makeStyles, spacing, typography, useTheme } from '@/shared/theme';
import { OutingCalendarEvent } from '../utils/calendarUtils';
import { outingStatusTextColor } from '../utils/outingStatusColors';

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
  const { colors } = useTheme();
  const textColor = outingStatusTextColor(event.outing.status, colors);
  return (
    <TouchableOpacity
      onPress={touchableProps.onPress}
      disabled={touchableProps.disabled}
      delayPressIn={touchableProps.delayPressIn}
      style={[touchableProps.style, styles.block]}
      accessibilityRole="button"
      accessibilityLabel={event.title}
    >
      <Text style={[styles.blockTitle, { color: textColor }]} numberOfLines={showTime ? 2 : 4}>
        {event.title}
      </Text>
      {showTime ? (
        <Text style={[styles.blockTime, { color: textColor }]}>
          {formatTime(event.start)} – {formatTime(event.end)}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(() => ({
  block: {
    overflow: 'hidden',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  blockTime: {
    fontSize: typography.fontSizes.xs,
    opacity: 0.8,
    ...typography.weight.regular,
  },
  blockTitle: {
    fontSize: typography.fontSizes.xs,
    ...typography.weight.semibold,
  },
}));
