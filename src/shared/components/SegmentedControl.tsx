import React from 'react';
import { StyleProp, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { makeStyles, opacity, radii, spacing, typography, MIN_TOUCH_TARGET } from '@/shared/theme';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Sélecteur d'onglets compact (ex : « À venir / Passées »). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
  testID,
}: SegmentedControlProps<T>) {
  const styles = useStyles();

  return (
    <View style={[styles.container, style]} accessibilityRole="tablist" testID={testID}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <TouchableOpacity
            key={option.value}
            style={[styles.segment, selected && styles.segmentSelected]}
            onPress={() => onChange(option.value)}
            activeOpacity={opacity.pressed}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            testID={testID ? `${testID}-${option.value}` : undefined}
          >
            <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={1}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    flexDirection: 'row',
    padding: spacing.xs,
  },
  label: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
    ...typography.weight.medium,
  },
  labelSelected: {
    color: colors.onPrimary,
    ...typography.weight.semibold,
  },
  segment: {
    alignItems: 'center',
    borderRadius: radii.md,
    flex: 1,
    justifyContent: 'center',
    minHeight: MIN_TOUCH_TARGET - spacing.xs,
    paddingVertical: spacing.sm,
  },
  segmentSelected: {
    backgroundColor: colors.primary,
  },
}));
