import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import { Calendar } from 'react-native-big-calendar';
import { Loader } from '@/shared/components';
import { makeStyles, radii, spacing, typography, useTheme, withAlpha } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useOutingsCalendarTheme } from '../hooks/useOutingsCalendarTheme';
import { useToday } from '../hooks/useToday';
import {
  CalendarMode,
  OutingCalendarEvent,
  formatCalendarTitle,
  isSameDay,
  isSamePeriod,
  outingsToCalendarEvents,
  shiftCalendarDate,
} from '../utils/calendarUtils';
import { CALENDAR_LOCALE } from '../utils/calendarLocale';
import { outingStatusColor } from '../utils/outingStatusColors';
import { createEventRenderer } from './createEventRenderer';
import { MonthDayNumber, MonthWeekdaysHeader } from './MonthCalendarParts';
import { OutingsCalendarNotice } from './OutingsCalendarNotice';
import { OutingsCalendarHeader } from './OutingsCalendarHeader';
import { OutingsCalendarModeSwitch } from './OutingsCalendarModeSwitch';

/** The day and week views open scrolled on the morning, not on midnight. */
const FIRST_VISIBLE_HOUR = 8;

/** Compact sizes: the month grid stops at this height (rows of about 55 px), hours are 40 px. */
const MONTH_MAX_HEIGHT = 420;
const HOUR_ROW_HEIGHT = 40;

export interface OutingsCalendarProps {
  outings: ReadonlyArray<OutingRow>;
  onPressOuting: (outing: OutingRow) => void;
  /** Zoom shown first (default: month). */
  initialMode?: CalendarMode;
  /** Adds a refresh button to the header when provided. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** First load in progress: a loader replaces the empty / hidden-outings messages. */
  loading?: boolean;
  testID?: string;
}

/**
 * Agenda of the outings (day / week / month): shows on which days an outing is planned.
 * Built on `react-native-big-calendar`, themed with the app palette.
 */
export const OutingsCalendar: React.FC<OutingsCalendarProps> = ({
  outings,
  onPressOuting,
  initialMode = 'month',
  onRefresh,
  refreshing = false,
  loading = false,
  testID = 'outings-calendar',
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [mode, setMode] = useState<CalendarMode>(initialMode);
  const today = useToday();
  const [date, setDate] = useState(today);
  const [height, setHeight] = useState(0);
  const previousToday = useRef(today);

  const events = useMemo(() => outingsToCalendarEvents(outings), [outings]);
  const hiddenOutingsCount = outings.length - events.length;
  const calendarTheme = useOutingsCalendarTheme();
  const renderEvent = useMemo(() => createEventRenderer(mode, colors), [mode, colors]);

  useEffect(() => {
    const yesterday = previousToday.current;
    previousToday.current = today;
    setDate((shown) => (isSameDay(shown, yesterday) ? today : shown));
  }, [today]);

  const handleLayout = (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height);
  const zoomOnDay = (day: Date) => {
    setDate(day);
    setMode('day');
  };
  const shift = (delta: number) => setDate((current) => shiftCalendarDate(current, mode, delta));

  return (
    <View style={styles.container} testID={testID}>
      <OutingsCalendarHeader
        title={formatCalendarTitle(date, mode)}
        onToday={() => setDate(today)}
        isOnToday={isSamePeriod(date, today, mode)}
        onPrevious={() => shift(-1)}
        onNext={() => shift(1)}
        onRefresh={onRefresh}
        refreshing={refreshing}
        testID={testID}
      />
      {loading ? (
        <Loader size="small" testID={`${testID}-loader`} />
      ) : (
        <OutingsCalendarNotice
          outingsCount={outings.length}
          hiddenOutingsCount={hiddenOutingsCount}
          testID={testID}
        />
      )}
      <View style={styles.body} onLayout={handleLayout} testID={`${testID}-body`}>
        {height > 0 ? (
          <Calendar<OutingCalendarEvent>
            events={events}
            height={mode === 'month' ? Math.min(height, MONTH_MAX_HEIGHT) : height}
            hourRowHeight={HOUR_ROW_HEIGHT}
            mode={mode}
            date={date}
            locale={CALENDAR_LOCALE}
            weekStartsOn={1}
            swipeEnabled={false}
            scrollOffsetMinutes={FIRST_VISIBLE_HOUR * 60}
            theme={calendarTheme}
            eventCellStyle={(event: OutingCalendarEvent) => ({
              backgroundColor: outingStatusColor(event.outing.status, colors),
              borderRadius: radii.sm,
            })}
            renderEvent={renderEvent}
            renderHeaderForMonthView={MonthWeekdaysHeader}
            renderCustomDateForMonth={(day) => (
              <MonthDayNumber date={day} shownMonth={date} today={today} />
            )}
            eventMinHeightForMonthView={10}
            moreLabel="+{moreCount}"
            bodyContainerStyle={styles.calendarBody}
            calendarCellStyle={mode === 'month' ? styles.monthCell : styles.hourCell}
            hourStyle={styles.hour}
            dayHeaderHighlightColor={colors.onPrimary}
            weekDayHeaderHighlightColor={colors.primaryText}
            onPressEvent={(event) => onPressOuting(event.outing)}
            onPressDateHeader={zoomOnDay}
            onPressCell={(pressed) => {
              if (mode === 'month') zoomOnDay(pressed);
            }}
          />
        ) : null}
      </View>
      <OutingsCalendarModeSwitch
        mode={mode}
        onModeChange={setMode}
        style={styles.modes}
        testID={`${testID}-mode`}
      />
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  calendarBody: {
    borderWidth: 0,
  },
  monthCell: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 0,
    margin: 2,
  },
  hourCell: {
    borderColor: withAlpha(colors.border, 0.18),
  },
  hour: {
    color: colors.textMuted,
    fontSize: typography.fontSizes.xs,
  },
  body: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  modes: {
    marginTop: spacing.sm,
  },
}));
