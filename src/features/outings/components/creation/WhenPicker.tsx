import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';
import { DayProposals } from '../../hooks/useDayProposals';
import { TicketFlights } from '../../hooks/useTicketFlights';
import { DayShortcut } from '../../types/creation';
import { buildDayShortcuts, isShortcutSelected } from '../../utils/proposalCalendarUtils';
import { WeekCalendar } from '../scheduling/WeekCalendar';
import { DayCell } from './DayCell';
import { DayMomentsPanel, DayMomentsPanelProps } from './DayMomentsPanel';
import { DayShortcuts } from './DayShortcuts';
import { NowShortcut } from './NowShortcut';

export interface WhenPickerProps {
  proposals: DayProposals;
  /** First day that can be proposed, and time from which its moments can be. */
  today: Date;
  onMomentsShown: DayMomentsPanelProps['onShown'];
  flights: TicketFlights;
}

/** « Quand ? »: right away, shortcuts, then four weeks of days, each with its moments. */
export const WhenPicker: React.FC<WhenPickerProps> = ({
  proposals,
  today,
  onMomentsShown,
  flights,
}) => {
  const [weekOffset, setWeekOffset] = useState(0);
  const shortcuts = useMemo(() => buildDayShortcuts(today), [today]);
  const { momentsByDay, activeDay, isNow } = proposals;

  const tapShortcut = (shortcut: DayShortcut) => {
    proposals.tapShortcut(shortcut);
    setWeekOffset(0);
  };
  const tapNow = () => {
    proposals.tapNow();
    setWeekOffset(0);
  };

  return (
    <View style={styles.container}>
      <NowShortcut selected={isNow} onPress={tapNow} />
      <DayShortcuts
        shortcuts={shortcuts}
        isSelected={(shortcut) => !isNow && isShortcutSelected(shortcut, momentsByDay)}
        onPress={tapShortcut}
      />
      <WeekCalendar
        today={today}
        weekOffset={weekOffset}
        onChangeWeekOffset={setWeekOffset}
        activeDay={activeDay}
        renderDay={(day, position) => (
          <DayCell
            day={day}
            moments={momentsByDay[day]}
            {...position}
            onPress={() => proposals.tapDay(day)}
            cellRef={flights.originRef('when', day)}
          />
        )}
        renderPanel={(day, column) => (
          <DayMomentsPanel
            day={day}
            moments={momentsByDay[day] ?? []}
            now={today}
            column={column}
            onToggleMoment={(moment) => proposals.tapMoment(day, moment)}
            onRemove={() => proposals.removeDay(day)}
            onShown={onMomentsShown}
          />
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
});
