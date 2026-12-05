import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import { Calendar, CalendarTouchableOpacityProps } from 'react-native-big-calendar';
// French day / month names of the calendar (it formats its dates with dayjs).
import 'dayjs/locale/fr';
import { AppText, Button, IconButton, SegmentedControl, SegmentOption } from '@/shared/components';
import { makeStyles, radii, spacing, typography, useTheme, withAlpha } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import {
  CalendarMode,
  OutingCalendarEvent,
  formatCalendarTitle,
  outingsToCalendarEvents,
  shiftCalendarDate,
} from '../utils/calendarUtils';
import {
  MonthDayNumber,
  MonthEventDot,
  MonthWeekdaysHeader,
  TimelineEvent,
  outingStatusColor,
} from './OutingsCalendarParts';

export const CALENDAR_MODE_OPTIONS: ReadonlyArray<SegmentOption<CalendarMode>> = [
  { value: 'day', label: 'Jour' },
  { value: 'week', label: 'Semaine' },
  { value: 'month', label: 'Mois' },
];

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
  testID = 'outings-calendar',
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [mode, setMode] = useState<CalendarMode>(initialMode);
  const [date, setDate] = useState(() => new Date());
  const [height, setHeight] = useState(0);

  const events = useMemo(() => outingsToCalendarEvents(outings), [outings]);
  const calendarTheme = useMemo(
    () => ({
      palette: {
        primary: { main: colors.primary, contrastText: colors.onPrimary },
        nowIndicator: colors.error,
        gray: {
          100: colors.surface,
          200: withAlpha(colors.border, 0.18),
          300: withAlpha(colors.border, 0.18),
          500: colors.textMuted,
          800: colors.textPrimary,
        },
        moreLabel: colors.textSecondary,
      },
      eventCellOverlappings: [{ main: colors.primary, contrastText: colors.onPrimary }],
    }),
    [colors],
  );

  const handleLayout = (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height);
  const shift = (delta: number) => setDate((current) => shiftCalendarDate(current, mode, delta));

  return (
    <View style={styles.container} testID={testID}>
      <SegmentedControl
        options={CALENDAR_MODE_OPTIONS}
        value={mode}
        onChange={setMode}
        style={styles.modes}
        testID={`${testID}-mode`}
      />
      <View style={styles.navigation}>
        <AppText variant="h3" style={styles.title} numberOfLines={1} testID={`${testID}-title`}>
          {formatCalendarTitle(date, mode)}
        </AppText>
        <Button
          title="Aujourd’hui"
          variant="ghost"
          size="sm"
          onPress={() => setDate(new Date())}
          testID={`${testID}-today`}
        />
        <IconButton
          icon="chevron-back"
          variant="ghost"
          accessibilityLabel="Période précédente"
          onPress={() => shift(-1)}
          testID={`${testID}-prev`}
        />
        <IconButton
          icon="chevron-forward"
          variant="ghost"
          accessibilityLabel="Période suivante"
          onPress={() => shift(1)}
          testID={`${testID}-next`}
        />
      </View>
      <View
        style={mode === 'month' ? styles.monthBody : styles.body}
        onLayout={handleLayout}
        testID={`${testID}-body`}
      >
        {height > 0 ? (
          <Calendar<OutingCalendarEvent>
            events={events}
            height={mode === 'month' ? Math.min(height, MONTH_MAX_HEIGHT) : height}
            hourRowHeight={HOUR_ROW_HEIGHT}
            mode={mode}
            date={date}
            locale="fr"
            weekStartsOn={1}
            swipeEnabled={false}
            scrollOffsetMinutes={FIRST_VISIBLE_HOUR * 60}
            theme={calendarTheme}
            eventCellTextColor={colors.onPrimary}
            eventCellStyle={(event: OutingCalendarEvent) => ({
              backgroundColor: outingStatusColor(event.outing.status, colors),
              borderRadius: radii.sm,
            })}
            renderEvent={
              mode === 'month'
                ? (event: OutingCalendarEvent, touchableProps: CalendarTouchableOpacityProps) => (
                    <MonthEventDot
                      key={touchableProps.key}
                      event={event}
                      touchableProps={touchableProps}
                      color={outingStatusColor(event.outing.status, colors)}
                    />
                  )
                : (event: OutingCalendarEvent, touchableProps: CalendarTouchableOpacityProps) => (
                    <TimelineEvent
                      key={touchableProps.key}
                      event={event}
                      touchableProps={touchableProps}
                      showTime={mode === 'day'}
                    />
                  )
            }
            renderHeaderForMonthView={MonthWeekdaysHeader}
            renderCustomDateForMonth={(day) => <MonthDayNumber date={day} shownMonth={date} />}
            eventMinHeightForMonthView={10}
            moreLabel="+{moreCount}"
            bodyContainerStyle={styles.calendarBody}
            calendarCellStyle={mode === 'month' ? styles.monthCell : styles.hourCell}
            hourStyle={styles.hour}
            dayHeaderHighlightColor={colors.onPrimary}
            weekDayHeaderHighlightColor={colors.primaryText}
            onPressEvent={(event) => onPressOuting(event.outing)}
            onPressDateHeader={(pressed) => {
              setDate(pressed);
              setMode('day');
            }}
          />
        ) : null}
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  calendarBody: {
    borderWidth: 0,
  },
  // Month: soft rounded tiles instead of a ruled grid.
  monthCell: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 0,
    margin: 2,
  },
  // Day / week: hour guides barely visible.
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
  // The month rows stretch to the body: a fixed body keeps the grid compact.
  monthBody: {
    height: MONTH_MAX_HEIGHT,
  },
  container: {
    flex: 1,
  },
  modes: {
    marginBottom: spacing.sm,
  },
  navigation: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
  },
}));
