import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, IconButton } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { DayProposals } from '../../hooks/useDayProposals';
import { DayShortcut } from '../../types/creation';
import { toDayKey } from '../../utils/availabilityUtils';
import {
  buildDayShortcuts,
  buildWeeks,
  formatWeeksTitle,
  isShortcutSelected,
  MAX_WEEK_OFFSET,
  WEEKS_PER_PAGE,
} from '../../utils/proposalCalendarUtils';
import { DayCell } from './DayCell';
import { DayMomentsPanel, DayMomentsPanelProps } from './DayMomentsPanel';
import { DayShortcuts } from './DayShortcuts';

const WEEKDAYS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] as const;

export interface WhenPickerProps {
  proposals: DayProposals;
  /** First day that can be proposed. */
  today: Date;
  onMomentsShown: DayMomentsPanelProps['onShown'];
}

/** « Quand ? »: shortcuts, then four weeks of days, each with its moments. */
export const WhenPicker: React.FC<WhenPickerProps> = ({ proposals, today, onMomentsShown }) => {
  const [weekOffset, setWeekOffset] = useState(0);
  const weeks = useMemo(() => buildWeeks(today, weekOffset), [today, weekOffset]);
  const shortcuts = useMemo(() => buildDayShortcuts(today), [today]);
  const todayKey = toDayKey(today);
  const { momentsByDay, activeDay } = proposals;

  const tapShortcut = (shortcut: DayShortcut) => {
    proposals.tapShortcut(shortcut);
    setWeekOffset(0);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <AppText variant="h2" style={styles.title}>
          Quand ?
        </AppText>
        <AppText weight="bold" color="secondary" testID="weeks-title">
          {formatWeeksTitle(weeks)}
        </AppText>
        <IconButton
          icon="chevron-back"
          variant="ghost"
          accessibilityLabel="Semaines précédentes"
          disabled={weekOffset === 0}
          onPress={() => setWeekOffset((offset) => offset - WEEKS_PER_PAGE)}
          testID="btn-previous-weeks"
        />
        <IconButton
          icon="chevron-forward"
          variant="ghost"
          accessibilityLabel="Semaines suivantes"
          disabled={weekOffset >= MAX_WEEK_OFFSET}
          onPress={() => setWeekOffset((offset) => offset + WEEKS_PER_PAGE)}
          testID="btn-next-weeks"
        />
      </View>
      <DayShortcuts
        shortcuts={shortcuts}
        isSelected={(shortcut) => isShortcutSelected(shortcut, momentsByDay)}
        onPress={tapShortcut}
      />
      <View>
        <View style={styles.week} aria-hidden>
          {WEEKDAYS.map((weekday) => (
            <AppText key={weekday} color="secondary" align="center" style={styles.weekday}>
              {weekday}
            </AppText>
          ))}
        </View>
        {weeks.map((week) => {
          const column = activeDay ? week.indexOf(activeDay) : -1;
          return (
            <View key={week[0]}>
              <View style={styles.week}>
                {week.map((day) => (
                  <DayCell
                    key={day}
                    day={day}
                    moments={momentsByDay[day]}
                    isToday={day === todayKey}
                    isPast={day < todayKey}
                    isActive={day === activeDay}
                    onPress={() => proposals.tapDay(day)}
                  />
                ))}
              </View>
              {activeDay && column >= 0 ? (
                <DayMomentsPanel
                  day={activeDay}
                  moments={momentsByDay[activeDay] ?? []}
                  column={column}
                  onToggleMoment={(moment) => proposals.tapMoment(activeDay, moment)}
                  onRemove={() => proposals.removeDay(activeDay)}
                  onShown={onMomentsShown}
                />
              ) : null}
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
