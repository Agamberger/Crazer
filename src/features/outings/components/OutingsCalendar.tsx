import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import { Calendar } from 'react-native-big-calendar';
// French day / month names of the calendar (it formats its dates with dayjs).
import 'dayjs/locale/fr';
import { AppText, Button, IconButton, SegmentedControl, SegmentOption } from '@/shared/components';
import { makeStyles, spacing, useTheme } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import {
  CalendarMode,
  OutingCalendarEvent,
  formatCalendarTitle,
  outingsToCalendarEvents,
  shiftCalendarDate,
} from '../utils/calendarUtils';

export const CALENDAR_MODE_OPTIONS: ReadonlyArray<SegmentOption<CalendarMode>> = [
  { value: 'day', label: 'Jour' },
  { value: 'week', label: 'Semaine' },
  { value: 'month', label: 'Mois' },
];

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
          200: colors.border,
          300: colors.border,
          500: colors.textSecondary,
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
        <IconButton
          icon="chevron-back"
          variant="ghost"
          accessibilityLabel="Période précédente"
          onPress={() => shift(-1)}
          testID={`${testID}-prev`}
        />
        <AppText weight="semibold" style={styles.title} testID={`${testID}-title`}>
          {formatCalendarTitle(date, mode)}
        </AppText>
        <IconButton
          icon="chevron-forward"
          variant="ghost"
          accessibilityLabel="Période suivante"
          onPress={() => shift(1)}
          testID={`${testID}-next`}
        />
      </View>
      <Button
        title="Aujourd’hui"
        variant="outline"
        size="sm"
        onPress={() => setDate(new Date())}
        style={styles.today}
        testID={`${testID}-today`}
      />
      <View style={styles.body} onLayout={handleLayout}>
        {height > 0 ? (
          <Calendar<OutingCalendarEvent>
            events={events}
            height={height}
            mode={mode}
            date={date}
            locale="fr"
            weekStartsOn={1}
            swipeEnabled={false}
            theme={calendarTheme}
            eventCellTextColor={colors.onPrimary}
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

const useStyles = makeStyles(() => ({
  body: {
    flex: 1,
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
    textAlign: 'center',
  },
  today: {
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
}));
