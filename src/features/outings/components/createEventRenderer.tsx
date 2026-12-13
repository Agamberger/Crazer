import React from 'react';
import type { CalendarTouchableOpacityProps } from 'react-native-big-calendar';
import { ThemeColors } from '@/shared/theme';
import { CalendarMode, OutingCalendarEvent } from '../utils/calendarUtils';
import { outingStatusColor } from '../utils/outingStatusColors';
import { MonthEventDot } from './MonthCalendarParts';
import { TimelineEvent } from './TimelineEvent';

export type OutingEventRenderer = (
  event: OutingCalendarEvent,
  touchableProps: CalendarTouchableOpacityProps,
) => React.ReactElement;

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
): OutingEventRenderer => {
  const renderMonthEvent: OutingEventRenderer = (event, touchableProps) => (
    <MonthEventDot
      key={touchableProps.key}
      event={event}
      touchableProps={touchableProps}
      color={outingStatusColor(event.outing.status, colors)}
    />
  );
  const renderTimelineEvent: OutingEventRenderer = (event, touchableProps) => (
    <TimelineEvent
      key={touchableProps.key}
      event={event}
      touchableProps={touchableProps}
      showTime={mode === 'day'}
    />
  );
  return mode === 'month' ? renderMonthEvent : renderTimelineEvent;
};
