import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { SegmentedControl, SegmentOption } from '@/shared/components';
import { CalendarMode } from '../utils/calendarUtils';

export const CALENDAR_MODE_OPTIONS: ReadonlyArray<SegmentOption<CalendarMode>> = [
  { value: 'day', label: 'Jour' },
  { value: 'week', label: 'Semaine' },
  { value: 'month', label: 'Mois' },
];

export interface OutingsCalendarModeSwitchProps {
  mode: CalendarMode;
  onModeChange: (mode: CalendarMode) => void;
  style?: StyleProp<ViewStyle>;
  testID: string;
}

/** Zoom switch of the agenda: day / week / month. */
export const OutingsCalendarModeSwitch: React.FC<OutingsCalendarModeSwitchProps> = ({
  mode,
  onModeChange,
  style,
  testID,
}) => (
  <SegmentedControl
    options={CALENDAR_MODE_OPTIONS}
    value={mode}
    onChange={onModeChange}
    style={style}
    testID={testID}
  />
);
