import React from 'react';
import { StyleProp, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { makeStyles, spacing, typography } from '@/shared/theme';

export interface SectionHeaderProps {
  title: string;
  /** Lien d'action à droite (ex : « Voir tout »). */
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  actionLabel,
  onAction,
  style,
  testID,
}) => {
  const styles = useStyles();
  return (
    <View style={[styles.container, style]} testID={testID}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {actionLabel && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          hitSlop={8}
          accessibilityRole="button"
          testID={testID ? `${testID}-action` : undefined}
        >
          <Text style={styles.action}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  action: {
    color: colors.primaryText,
    fontSize: typography.fontSizes.sm,
    ...typography.weight.semibold,
  },
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.lg,
    ...typography.heading,
  },
}));
