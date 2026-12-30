import React from 'react';
import { StyleSheet } from 'react-native';
import { Button } from '@/shared/components';
import { MIN_TOUCH_TARGET } from '@/shared/theme';
import { DayMoment } from '../../types/creation';
import { DAY_MOMENTS, isMomentPast } from '../../utils/momentUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { DayPanel, DayPanelProps } from '../scheduling/DayPanel';
import { MomentButton } from './MomentButton';

export interface DayMomentsPanelProps extends Pick<DayPanelProps, 'day' | 'now' | 'column'> {
  /** Proposed moments; none when the day is only being looked at. */
  moments: DayMoment[];
  onToggleMoment: (moment: DayMoment) => void;
  onRemove: () => void;
  onShown: NonNullable<DayPanelProps['onShown']>;
}

/** « Matin / Aprem / Soir » of a day proposed for a new outing. */
export const DayMomentsPanel: React.FC<DayMomentsPanelProps> = ({
  day,
  moments,
  now,
  column,
  onToggleMoment,
  onRemove,
  onShown,
}) => {
  const dayLabel = formatLongDay(day);
  return (
    <DayPanel
      day={day}
      now={now}
      column={column}
      onShown={onShown}
      action={
        moments.length > 0 ? (
          <Button
            title="Retirer"
            variant="ghost"
            size="sm"
            onPress={onRemove}
            accessibilityLabel={`Retirer ${dayLabel.toLowerCase()}`}
            style={styles.remove}
            testID="btn-remove-day"
          />
        ) : null
      }
    >
      {DAY_MOMENTS.map(({ value, label }) => (
        <MomentButton
          key={value}
          label={label}
          moment={value}
          dayLabel={dayLabel}
          selected={moments.includes(value)}
          isPast={isMomentPast(day, value, now)}
          onPress={() => onToggleMoment(value)}
          testID={`moment-${day}-${value}`}
        />
      ))}
    </DayPanel>
  );
};

const styles = StyleSheet.create({
  remove: {
    minHeight: MIN_TOUCH_TARGET,
  },
});
