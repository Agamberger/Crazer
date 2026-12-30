import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import {
  ILLUSTRATION_COLORS,
  makeStyles,
  opacity,
  radii,
  readableTint,
  useTheme,
} from '@/shared/theme';
import { DayMoment } from '../../types/creation';
import { MOMENT_ILLUSTRATIONS } from '../../utils/illustrationUtils';

export interface MomentButtonProps {
  label: string;
  moment: DayMoment;
  dayLabel: string;
  selected: boolean;
  /** Already over: it cannot be proposed any more. */
  isPast: boolean;
  onPress: () => void;
  testID: string;
}

/** A moment of the open day: dashed, then in the color of its sky once proposed. */
export const MomentButton: React.FC<MomentButtonProps> = ({
  label,
  moment,
  dayLabel,
  selected,
  isPast,
  onPress,
  testID,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const scale = usePop(selected);
  const { icon, color } = MOMENT_ILLUSTRATIONS[moment];
  const { ink } = ILLUSTRATION_COLORS;
  return (
    <Animated.View style={[styles.item, { transform: [{ scale }] }]}>
      <TouchableOpacity
        style={[
          styles.button,
          selected && [styles.selected, { backgroundColor: color }],
          isPast && !selected && styles.past,
        ]}
        onPress={onPress}
        disabled={isPast && !selected}
        activeOpacity={opacity.pressed}
        accessibilityRole="button"
        accessibilityLabel={`${dayLabel}, ${label.toLowerCase()}${isPast ? ', passé' : ''}`}
        accessibilityState={{ selected, disabled: isPast && !selected }}
        testID={testID}
      >
        <Ionicons
          name={icon}
          size={30}
          color={selected ? ink : readableTint(color, colors.background)}
        />
        <AppText weight="bold" style={selected && styles.labelSelected}>
          {label}
        </AppText>
      </TouchableOpacity>
      {selected ? (
        <View style={styles.check} pointerEvents="none">
          <Ionicons name="checkmark" size={14} color={colors.onPrimary} />
        </View>
      ) : null}
    </Animated.View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  button: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderColor: colors.textMuted,
    borderRadius: radii.lg,
    borderStyle: 'dashed',
    borderWidth: 2,
    gap: 4,
    justifyContent: 'center',
    minHeight: 80,
  },
  check: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.surface,
    borderRadius: radii.full,
    borderWidth: 3,
    height: 28,
    justifyContent: 'center',
    position: 'absolute',
    right: -6,
    top: -6,
    width: 28,
  },
  item: {
    flex: 1,
  },
  labelSelected: {
    color: ILLUSTRATION_COLORS.ink,
  },
  past: {
    borderColor: colors.transparent,
    opacity: opacity.disabled,
  },
  selected: {
    borderColor: colors.transparent,
  },
}));
