import { Ionicons } from '@expo/vector-icons';
import React, { useRef } from 'react';
import { Animated, DimensionValue, TouchableOpacity, View } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import {
  iconSizes,
  ILLUSTRATION_COLORS,
  makeStyles,
  opacity,
  radii,
  spacing,
  useTheme,
} from '@/shared/theme';
import { DayMoment } from '../../types/creation';
import { DayKey } from '../../types/scheduling';
import { MOMENT_ILLUSTRATIONS } from '../../utils/illustrationUtils';
import { DAY_MOMENTS } from '../../utils/momentUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';

const POINTER_SIZE = 14;

interface MomentButtonProps {
  label: string;
  moment: DayMoment;
  dayLabel: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}

const MomentButton: React.FC<MomentButtonProps> = ({
  label,
  moment,
  dayLabel,
  selected,
  onPress,
  testID,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const scale = usePop(selected);
  const { icon, color } = MOMENT_ILLUSTRATIONS[moment];
  const foreground = selected ? ILLUSTRATION_COLORS.ink : colors.textPrimary;
  return (
    <Animated.View style={[styles.momentItem, { transform: [{ scale }] }]}>
      <TouchableOpacity
        style={[styles.moment, selected && { backgroundColor: color }]}
        onPress={onPress}
        activeOpacity={opacity.pressed}
        accessibilityRole="button"
        accessibilityLabel={`${dayLabel}, ${label.toLowerCase()}`}
        accessibilityState={{ selected }}
        testID={testID}
      >
        <Ionicons name={icon} size={iconSizes.md} color={foreground} />
        <AppText weight="bold" style={{ color: foreground }}>
          {label}
        </AppText>
      </TouchableOpacity>
    </Animated.View>
  );
};

export interface DayMomentsPanelProps {
  day: DayKey;
  moments: DayMoment[];
  /** Column of the day in its week, from 0 to 6: the panel points at it. */
  column: number;
  onToggleMoment: (moment: DayMoment) => void;
  onRemove: () => void;
  /** Called once laid out, to bring the panel into view. */
  onShown: (panel: React.ComponentRef<typeof View> | null) => void;
}

/** « Matin / Aprem / Soir » of a proposed day, open just under its week. */
export const DayMomentsPanel: React.FC<DayMomentsPanelProps> = ({
  day,
  moments,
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
        <AppText weight="bold" style={styles.day}>
          {dayLabel}
        </AppText>
        <Button
          title="Retirer"
          variant="ghost"
          size="sm"
          onPress={onRemove}
          accessibilityLabel={`Retirer ${dayLabel.toLowerCase()}`}
          style={styles.remove}
          testID="btn-remove-day"
        />
      </View>
      <View style={styles.moments}>
        {DAY_MOMENTS.map(({ value, label }) => (
          <MomentButton
            key={value}
            label={label}
            moment={value}
            dayLabel={dayLabel}
            selected={moments.includes(value)}
            onPress={() => onToggleMoment(value)}
            testID={`moment-${day}-${value}`}
          />
        ))}
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  day: {
    flex: 1,
    paddingLeft: spacing.xs,
  },
  moment: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: 7,
    justifyContent: 'center',
    minHeight: 50,
  },
  momentItem: {
    flex: 1,
  },
  moments: {
    flexDirection: 'row',
    gap: 6,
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
    minHeight: 44,
  },
  top: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
}));
