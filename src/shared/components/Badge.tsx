import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { radii, spacing, ThemeColors, typography, useTheme } from '@/shared/theme';

export type BadgeTone =
  'primary' | 'secondary' | 'info' | 'neutral' | 'success' | 'warning' | 'error';

export interface BadgeProps {
  /** Texte ou nombre affiché. Les nombres > `max` deviennent `max+`. */
  label: string | number;
  tone?: BadgeTone;
  max?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Background and text color of each tone; status tones use a tint so the text stays readable. */
const badgeTones = (colors: ThemeColors): Record<BadgeTone, { bg: string; fg: string }> => ({
  primary: { bg: colors.primary, fg: colors.onPrimary },
  secondary: { bg: colors.secondary, fg: colors.onSecondary },
  info: { bg: colors.infoBackground, fg: colors.primaryText },
  neutral: { bg: colors.surfaceLight, fg: colors.textSecondary },
  success: { bg: colors.successBackground, fg: colors.success },
  warning: { bg: colors.warningBackground, fg: colors.warning },
  error: { bg: colors.errorBackground, fg: colors.error },
});

/** Petite étiquette de statut ou compteur de notifications. */
export const Badge: React.FC<BadgeProps> = ({
  label,
  tone = 'primary',
  max = 99,
  style,
  testID,
}) => {
  const text = typeof label === 'number' && label > max ? `${max}+` : String(label);
  const { colors } = useTheme();
  const { bg, fg } = badgeTones(colors)[tone];

  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]} testID={testID}>
      <Text style={[styles.text, { color: fg }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radii.full,
    justifyContent: 'center',
    minHeight: 24,
    minWidth: 24,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
  },
  text: {
    fontSize: typography.fontSizes.xs,
    ...typography.weight.bold,
  },
});
