import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles, radii, spacing, typography, useTheme } from '@/shared/theme';
import { Button } from './Button';
import { IconName } from './types';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Écran / bloc vide avec appel à l'action (liste vide, aucun résultat…). */
export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon = 'sparkles-outline',
  actionLabel,
  onAction,
  style,
  testID = 'empty-state',
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.container, style]} testID={testID}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={32} color={colors.primaryText} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <Button
          title={actionLabel}
          onPress={onAction}
          size="sm"
          style={styles.action}
          testID={`${testID}-action`}
        />
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  action: {
    marginTop: spacing.md,
  },
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  description: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
    ...typography.weight.regular,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  iconCircle: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.full,
    height: 64,
    justifyContent: 'center',
    marginBottom: spacing.md,
    width: 64,
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.lg,
    ...typography.heading,
    textAlign: 'center',
  },
}));
