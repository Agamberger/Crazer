import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Chip, IconName, MultiDateCalendar } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { DayMoment } from '../../types/creation';
import { DayKey } from '../../types/scheduling';
import { formatDayLabel } from '../../utils/availabilityUtils';
import { DAY_MOMENTS } from '../../utils/momentUtils';

const MOMENT_ICONS: Record<DayMoment, IconName> = {
  morning: 'partly-sunny',
  afternoon: 'sunny',
  evening: 'moon',
};

export interface DayMomentsPickerProps {
  days: DayKey[];
  onChangeDays: (days: DayKey[]) => void;
  momentsByDay: Record<DayKey, DayMoment[]>;
  onToggleMoment: (day: DayKey, moment: DayMoment) => void;
  minDate: Date;
}

/** Days picked in the month, then the moments (morning, afternoon, evening) of each one. */
export const DayMomentsPicker: React.FC<DayMomentsPickerProps> = ({
  days,
  onChangeDays,
  momentsByDay,
  onToggleMoment,
  minDate,
}) => (
  <View>
    <MultiDateCalendar
      values={days}
      onChange={onChangeDays}
      minDate={minDate}
      showSelectedDays={false}
      testID="creation-calendar"
    />
    {days.length === 0 ? (
      <AppText color="secondary" testID="days-hint">
        Touche un ou plusieurs jours. Sinon, tu choisiras plus tard.
      </AppText>
    ) : null}
    {days.map((day) => (
      <View key={day} style={styles.day} testID={`day-moments-${day}`}>
        <AppText weight="bold">{formatDayLabel(day)}</AppText>
        <View style={styles.moments}>
          {DAY_MOMENTS.map(({ value, label }) => (
            <Chip
              key={value}
              label={label}
              icon={MOMENT_ICONS[value]}
              selected={(momentsByDay[day] ?? []).includes(value)}
              onPress={() => onToggleMoment(day, value)}
              accessibilityLabel={`${formatDayLabel(day)}, ${label.toLowerCase()}`}
              style={styles.moment}
              testID={`moment-${day}-${value}`}
            />
          ))}
        </View>
      </View>
    ))}
    {days.some((day) => (momentsByDay[day] ?? []).length === 0) ? (
      <AppText variant="bodySmall" color="secondary">
        Sans moment choisi, on part sur le soir. Tu pourras changer ensuite.
      </AppText>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  day: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  moment: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  moments: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
