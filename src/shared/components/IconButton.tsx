import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TouchableOpacity, TouchableOpacityProps } from 'react-native';
import { iconSizes, MIN_TOUCH_TARGET, opacity, radii, ThemeColors, useTheme } from '@/shared/theme';
import { ComponentSize, IconName } from './types';

export type IconButtonVariant = 'filled' | 'surface' | 'ghost';

export interface IconButtonProps extends Omit<TouchableOpacityProps, 'accessibilityLabel'> {
  icon: IconName;
  /** Obligatoire : un bouton icône n'a pas de texte visible. */
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  size?: ComponentSize;
  /** Size of the icon alone; the one of `size` by default. */
  iconSize?: number;
  color?: string;
}

const DIMENSIONS: Record<ComponentSize, { box: number; icon: number }> = {
  sm: { box: 32, icon: iconSizes.sm },
  md: { box: MIN_TOUCH_TARGET, icon: iconSizes.md },
  lg: { box: 52, icon: iconSizes.lg },
};

const variantColors = (
  colors: ThemeColors,
): Record<IconButtonVariant, { background: string; icon: string }> => ({
  filled: { background: colors.primary, icon: colors.onPrimary },
  surface: { background: colors.surface, icon: colors.textPrimary },
  ghost: { background: colors.transparent, icon: colors.textSecondary },
});

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  variant = 'surface',
  size = 'md',
  iconSize,
  color,
  disabled,
  style,
  ...props
}) => {
  const { colors } = useTheme();

  const { box, icon: defaultIconSize } = DIMENSIONS[size];
  const variantColor = variantColors(colors)[variant];
  const iconColor = color ?? variantColor.icon;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        { backgroundColor: variantColor.background, height: box, width: box },
        disabled && styles.disabled,
        style,
      ]}
      disabled={disabled}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      hitSlop={8}
      {...props}
    >
      <Ionicons name={icon} size={iconSize ?? defaultIconSize} color={iconColor} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderRadius: radii.md,
    justifyContent: 'center',
  },
  disabled: {
    opacity: opacity.disabled,
  },
});
