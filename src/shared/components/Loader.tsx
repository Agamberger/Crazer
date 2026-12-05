import React from 'react';
import { ActivityIndicator, StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles, spacing, typography, useTheme } from '@/shared/theme';

export interface LoaderProps {
  message?: string;
  /** Occupe tout l'espace disponible et centre le spinner. */
  fullScreen?: boolean;
  size?: 'small' | 'large';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const Loader: React.FC<LoaderProps> = ({
  message,
  fullScreen = false,
  size = 'large',
  style,
  testID = 'loader',
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View
      style={[styles.container, fullScreen && styles.fullScreen, style]}
      accessibilityRole="progressbar"
      accessibilityLabel={message ?? 'Chargement en cours'}
      testID={testID}
    >
      <ActivityIndicator size={size} color={colors.primaryText} />
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  fullScreen: {
    backgroundColor: colors.background,
    flex: 1,
  },
  message: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
    ...typography.weight.regular,
    marginTop: spacing.sm,
  },
}));
