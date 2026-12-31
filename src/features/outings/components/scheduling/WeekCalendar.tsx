import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, IconButton } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { DayKey } from '../../types/scheduling';
import { toDayKey } from '../../utils/availabilityUtils';
import { isDayOver } from '../../utils/momentUtils';
import {
  buildWeeks,
  formatWeeksTitle,
  MAX_WEEK_OFFSET,
  WEEKS_PER_PAGE,
} from '../../utils/proposalCalendarUtils';

const WEEKDAYS = [
  { id: 'monday', letter: 'L' },
  { id: 'tuesday', letter: 'M' },
  { id: 'wednesday', letter: 'M' },
  { id: 'thursday', letter: 'J' },
  { id: 'friday', letter: 'V' },
  { id: 'saturday', letter: 'S' },
  { id: 'sunday', letter: 'D' },
] as const;

/** Where a day of the calendar stands. */
export interface DayPosition {
  isToday: boolean;
  isPast: boolean;
  /** Its panel is open under the week. */
  isActive: boolean;
}

export interface WeekCalendarProps {
  /** Now: today is past once its evening is over. */
  today: Date;
  /** Weeks skipped before the first one shown. */
  weekOffset: number;
  onChangeWeekOffset: (offset: number) => void;
  activeDay: DayKey | null;
  testID?: string;
  renderDay: (day: DayKey, position: DayPosition) => React.ReactElement;
  /** Panel of the open day, under its week; `column` goes from 0 to 6. */
  renderPanel: (day: DayKey, column: number) => React.ReactElement;
}

/** Four weeks of days, with the panel of the open one just under its week. */
export const WeekCalendar: React.FC<WeekCalendarProps> = ({
  today,
  weekOffset,
  onChangeWeekOffset,
  activeDay,
  testID,
  renderDay,
  renderPanel,
}) => {
  const weeks = useMemo(() => buildWeeks(today, weekOffset), [today, weekOffset]);
  const todayKey = toDayKey(today);
  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.header}>
        <AppText variant="h2" style={styles.title} testID="weeks-title">
          {formatWeeksTitle(weeks)}
        </AppText>
        <IconButton
          icon="chevron-back"
          variant="ghost"
          accessibilityLabel="Semaines précédentes"
          disabled={weekOffset === 0}
          onPress={() => onChangeWeekOffset(weekOffset - WEEKS_PER_PAGE)}
          testID="btn-previous-weeks"
        />
        <IconButton
          icon="chevron-forward"
          variant="ghost"
          accessibilityLabel="Semaines suivantes"
          disabled={weekOffset >= MAX_WEEK_OFFSET}
          onPress={() => onChangeWeekOffset(weekOffset + WEEKS_PER_PAGE)}
          testID="btn-next-weeks"
        />
      </View>
      <View>
        <View style={styles.week} aria-hidden>
          {WEEKDAYS.map(({ id, letter }) => (
            <AppText key={id} color="secondary" align="center" style={styles.weekday}>
              {letter}
            </AppText>
          ))}
        </View>
        {weeks.map((week) => {
          const column = activeDay ? week.indexOf(activeDay) : -1;
          return (
            <View key={week[0]}>
              <View style={styles.week}>
                {week.map((day) => (
                  <React.Fragment key={day}>
                    {renderDay(day, {
                      isToday: day === todayKey,
                      isPast: isDayOver(day, today),
                      isActive: day === activeDay,
                    })}
                  </React.Fragment>
                ))}
              </View>
              {activeDay && column >= 0 ? renderPanel(activeDay, column) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  title: {
    flex: 1,
  },
  week: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    fontSize: 13,
    paddingBottom: spacing.xs,
  },
});
