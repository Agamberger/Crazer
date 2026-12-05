import React from 'react';
import { StyleSheet, Text, TextProps, TextStyle } from 'react-native';
import { FontWeightName, ThemeColors, typography, useTheme } from '@/shared/theme';

export type AppTextVariant = 'h1' | 'h2' | 'h3' | 'body' | 'bodySmall' | 'caption' | 'label';
export type AppTextColor =
  'primary' | 'secondary' | 'muted' | 'accent' | 'success' | 'warning' | 'error';
export type AppTextWeight = FontWeightName;

export interface AppTextProps extends TextProps {
  variant?: AppTextVariant;
  color?: AppTextColor;
  /** Body weight. Headings always use the display font, so it is ignored on h1–h3. */
  weight?: AppTextWeight;
  align?: 'left' | 'center' | 'right';
  children: React.ReactNode;
}

const HEADING_VARIANTS: ReadonlySet<AppTextVariant> = new Set(['h1', 'h2', 'h3']);

const textColor = (colors: ThemeColors, color: AppTextColor): string =>
  ({
    primary: colors.textPrimary,
    secondary: colors.textSecondary,
    muted: colors.textMuted,
    accent: colors.primaryText,
    success: colors.success,
    warning: colors.warning,
    error: colors.error,
  })[color];

/** Text styled with the Crazer theme. Use it instead of `Text`. */
export const AppText: React.FC<AppTextProps> = ({
  variant = 'body',
  color = 'primary',
  weight,
  align,
  style,
  children,
  ...props
}) => {
  const { colors } = useTheme();
  const isHeading = HEADING_VARIANTS.has(variant);

  return (
    <Text
      style={[
        VARIANT_STYLES[variant],
        { color: textColor(colors, color) },
        weight && !isHeading ? typography.weight[weight] : null,
        align ? { textAlign: align } : null,
        style,
      ]}
      accessibilityRole={isHeading ? 'header' : undefined}
      {...props}
    >
      {children}
    </Text>
  );
};

const styles = StyleSheet.create({
  body: {
    fontSize: typography.fontSizes.md,
    lineHeight: 21,
    ...typography.weight.regular,
  },
  bodySmall: {
    fontSize: typography.fontSizes.sm,
    lineHeight: 19,
    ...typography.weight.regular,
  },
  caption: {
    fontSize: typography.fontSizes.xs,
    ...typography.weight.regular,
  },
  h1: {
    fontSize: typography.fontSizes.xxl + 2,
    lineHeight: 33,
    ...typography.heading,
  },
  h2: {
    fontSize: typography.fontSizes.xl,
    lineHeight: 26,
    ...typography.heading,
  },
  h3: {
    fontSize: typography.fontSizes.lg,
    lineHeight: 22,
    ...typography.heading,
  },
  label: {
    fontSize: typography.fontSizes.xs,
    ...typography.weight.semibold,
  },
});

const VARIANT_STYLES: Record<AppTextVariant, TextStyle> = {
  body: styles.body,
  bodySmall: styles.bodySmall,
  caption: styles.caption,
  h1: styles.h1,
  h2: styles.h2,
  h3: styles.h3,
  label: styles.label,
};
