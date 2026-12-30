import React, { useRef } from 'react';
import { DimensionValue, View } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { makeStyles, MIN_TOUCH_TARGET, radii, spacing } from '@/shared/theme';
import { DayMoment } from '../../types/creation';
import { DayKey } from '../../types/scheduling';
import { DAY_MOMENTS, isMomentPast } from '../../utils/momentUtils';
import {
  formatDaysAhead,
  formatLongDay,
  formatWeekdayName,
} from '../../utils/proposalCalendarUtils';
import { MomentButton } from './MomentButton';

const POINTER_SIZE = 14;

export interface DayMomentsPanelProps {
  day: DayKey;
  /** Proposed moments; none when the day is only being looked at. */
  moments: DayMoment[];
  /** Moments already over at that time cannot be proposed. */
  now: Date;
  /** Column of the day in its week, from 0 to 6: the panel points at it. */
  column: number;
  onToggleMoment: (moment: DayMoment) => void;
  onRemove: () => void;
  /** Called once laid out, to bring the panel into view. */
  onShown: (panel: React.ComponentRef<typeof View> | null) => void;
}

/** « Matin / Aprem / Soir » of a day, open just under its week. */
export const DayMomentsPanel: React.FC<DayMomentsPanelProps> = ({
  day,
  moments,
  now,
  column,
  onToggleMoment,
  onRemove,
  onShown,
}) => {
  const styles = useStyles();
  const panel = useRef<React.ComponentRef<typeof View>>(null);
  const dayLabel = formatLongDay(day);
  const left: DimensionValue = `${((column + 0.5) * 100) / 7}%`;
  return (
    <View
      ref={panel}
      style={styles.panel}
      onLayout={() => onShown(panel.current)}
      testID={`day-moments-${day}`}
    >
      <View style={[styles.pointer, { left }]} />
      <View style={styles.top}>
        <AppText weight="bold">{formatWeekdayName(day)}</AppText>
        <AppText variant="bodySmall" color="secondary" style={styles.distance}>
          {formatDaysAhead(day, now)}
        </AppText>
        {moments.length > 0 ? (
          <Button
            title="Retirer"
            variant="ghost"
            size="sm"
            onPress={onRemove}
            accessibilityLabel={`Retirer ${dayLabel.toLowerCase()}`}
            style={styles.remove}
            testID="btn-remove-day"
          />
        ) : null}
      </View>
      <View style={styles.moments}>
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
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  distance: {
    flex: 1,
  },
  moments: {
    flexDirection: 'row',
    gap: 9,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    marginVertical: spacing.sm,
    padding: 10,
    paddingTop: spacing.xs,
  },
  pointer: {
    backgroundColor: colors.surface,
    borderRadius: 3,
    height: POINTER_SIZE,
    marginLeft: -POINTER_SIZE / 2,
    position: 'absolute',
    top: -6,
    transform: [{ rotate: '45deg' }],
    width: POINTER_SIZE,
  },
  remove: {
    minHeight: MIN_TOUCH_TARGET,
  },
  top: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
    minHeight: MIN_TOUCH_TARGET,
    paddingLeft: spacing.xs,
  },
}));
