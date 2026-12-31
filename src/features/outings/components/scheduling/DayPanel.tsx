import React, { useRef } from 'react';
import { DimensionValue, View } from 'react-native';
import { AppText } from '@/shared/components';
import { makeStyles, MIN_TOUCH_TARGET, radii, spacing } from '@/shared/theme';
import { DayKey } from '../../types/scheduling';
import { formatDaysAhead, formatWeekdayName } from '../../utils/proposalCalendarUtils';

const POINTER_SIZE = 14;

export interface DayPanelProps {
  day: DayKey;
  now: Date;
  /** Column of the day in its week, from 0 to 6: the panel points at it. */
  column: number;
  /** Next to the name of the day. */
  action?: React.ReactNode;
  /** Its moments, side by side. */
  children: React.ReactNode;
  /** Under its moments. */
  footer?: React.ReactNode;
  /** Called once laid out, to bring the panel into view. */
  onShown?: (panel: React.ComponentRef<typeof View> | null) => void;
}

/** What opens just under the week of a day. */
export const DayPanel: React.FC<DayPanelProps> = ({
  day,
  now,
  column,
  action,
  children,
  footer,
  onShown,
}) => {
  const styles = useStyles();
  const panel = useRef<React.ComponentRef<typeof View>>(null);
  const left: DimensionValue = `${((column + 0.5) * 100) / 7}%`;
  return (
    <View
      ref={panel}
      style={styles.panel}
      onLayout={() => onShown?.(panel.current)}
      testID={`day-moments-${day}`}
    >
      <View style={[styles.pointer, { left }]} />
      <View style={styles.top}>
        <AppText weight="bold">{formatWeekdayName(day)}</AppText>
        <AppText variant="bodySmall" color="secondary" style={styles.distance}>
          {formatDaysAhead(day, now)}
        </AppText>
        {action}
      </View>
      <View style={styles.moments}>{children}</View>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  distance: {
    flex: 1,
  },
  footer: {
    paddingTop: spacing.sm,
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
  top: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
    minHeight: MIN_TOUCH_TARGET,
    paddingLeft: spacing.xs,
  },
}));
