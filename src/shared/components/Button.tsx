import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  TouchableOpacityProps,
  View,
  ViewStyle,
} from 'react-native';
import {
  iconSizes,
  MIN_TOUCH_TARGET,
  opacity,
  radii,
  spacing,
  ThemeColors,
  typography,
  useTheme,
} from '@/shared/theme';
import { ComponentSize, IconName } from './types';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

export interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: ButtonVariant;
  size?: ComponentSize;
  loading?: boolean;
  /** Icône Ionicons affichée avant le texte. */
  leftIcon?: IconName;
  /** Icône Ionicons affichée après le texte. */
  rightIcon?: IconName;
  /** Le bouton occupe toute la largeur disponible. */
  fullWidth?: boolean;
  textStyle?: StyleProp<TextStyle>;
}

/** Background, text and border of each variant in the given theme. */
const variantColors = (
  colors: ThemeColors,
): Record<ButtonVariant, { background: string; foreground: string; border?: string }> => ({
  primary: { background: colors.primary, foreground: colors.onPrimary },
  secondary: { background: colors.secondary, foreground: colors.onSecondary },
  outline: {
    background: colors.transparent,
    foreground: colors.textPrimary,
    border: colors.border,
  },
  ghost: { background: colors.transparent, foreground: colors.primaryText },
  // The page background reads well on the error red in dark and light themes alike.
  danger: { background: colors.error, foreground: colors.background },
});

const ICON_SIZE: Record<ComponentSize, number> = {
  sm: iconSizes.sm,
  md: iconSizes.md,
  lg: iconSizes.lg,
};

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  style,
  textStyle,
  disabled,
  accessibilityLabel,
  ...props
}) => {
  const { colors } = useTheme();

  const isDisabled = Boolean(disabled || loading);
  const palette = variantColors(colors)[variant];
  const backgroundColor =
    disabled && palette.border === undefined ? colors.surfaceLight : palette.background;
  const foreground = disabled ? colors.textMuted : palette.foreground;
  const borderColor =
    palette.border === undefined ? undefined : disabled ? colors.border : palette.border;

  return (
    <TouchableOpacity
      style={[
        styles.button,
        SIZE_STYLES[size].button,
        { backgroundColor },
        borderColor ? [styles.bordered, { borderColor }] : null,
        fullWidth && styles.fullWidth,
        style,
      ]}
      disabled={isDisabled}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={foreground} size="small" testID="button-loader" />
      ) : (
        <View style={styles.content}>
          {leftIcon ? (
            <Ionicons
              name={leftIcon}
              size={ICON_SIZE[size]}
              color={foreground}
              style={styles.leftIcon}
            />
          ) : null}
          <Text style={[styles.text, SIZE_STYLES[size].text, { color: foreground }, textStyle]}>
            {title}
          </Text>
          {rightIcon ? (
            <Ionicons
              name={rightIcon}
              size={ICON_SIZE[size]}
              color={foreground}
              style={styles.rightIcon}
            />
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  bordered: {
    borderWidth: 1.5,
  },
  button: {
    alignItems: 'center',
    borderRadius: radii.lg,
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  leftIcon: {
    marginRight: spacing.sm,
  },
  rightIcon: {
    marginLeft: spacing.sm,
  },
  text: {
    ...typography.weight.bold,
  },
});

const sizeStyles = StyleSheet.create({
  lg: {
    minHeight: 60,
    paddingHorizontal: spacing.xl,
  },
  md: {
    minHeight: 54,
    paddingHorizontal: spacing.lg,
  },
  sm: {
    borderRadius: radii.md,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
  },
});

const textSizeStyles = StyleSheet.create({
  lg: { fontSize: typography.fontSizes.lg },
  md: { fontSize: typography.fontSizes.md + 1 },
  sm: { fontSize: typography.fontSizes.sm },
});

const SIZE_STYLES: Record<ComponentSize, { button: ViewStyle; text: TextStyle }> = {
  sm: { button: sizeStyles.sm, text: textSizeStyles.sm },
  md: { button: sizeStyles.md, text: textSizeStyles.md },
  lg: { button: sizeStyles.lg, text: textSizeStyles.lg },
};
