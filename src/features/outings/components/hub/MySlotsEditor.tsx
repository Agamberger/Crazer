import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Checkbox, TimeRange } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { DayKey, DaySlots } from '../../types/scheduling';
import { formatDayLabel } from '../../utils/availabilityUtils';
import { DaySlotsField } from '../scheduling/DaySlotsField';

export interface MySlotsEditorProps {
  days: DayKey[];
  /** My slots of each day I am available; no entry = not available that day. */
  slots: DaySlots;
  onChangeAvailable: (day: DayKey, available: boolean) => void;
  onChangeSlots: (day: DayKey, slots: TimeRange[]) => void;
}

/** « Mes dispos »: for each candidate day, available or not, and my slots. */
export const MySlotsEditor: React.FC<MySlotsEditorProps> = ({
  days,
  slots,
  onChangeAvailable,
  onChangeSlots,
}) => (
  <View style={styles.container}>
    {days.map((day) => (
      <View key={day} style={styles.day}>
        <Checkbox
          label={formatDayLabel(day)}
          checked={slots[day] !== undefined}
          onChange={(checked) => onChangeAvailable(day, checked)}
          testID={`my-day-${day}`}
        />
        {slots[day] ? (
          <DaySlotsField
            slots={slots[day]}
            onChange={(changed) => onChangeSlots(day, changed)}
            testID={`my-slot-${day}`}
          />
        ) : null}
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  day: {
    gap: spacing.xs,
  },
});
