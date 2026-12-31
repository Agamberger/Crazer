import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { iconSizes, makeStyles, opacity, spacing, typography, useTheme } from '@/shared/theme';

export interface InvitationRowProps {
  label: string;
  accessibilityLabel: string;
  /** Shown instead of the content while nothing is chosen. */
  emptyText: string;
  isEmpty: boolean;
  onPress: () => void;
  disabled: boolean;
  children: React.ReactNode;
  testID: string;
}

/** A line of the invitation: what was chosen, and the way back to change it. */
export const InvitationRow: React.FC<InvitationRowProps> = ({
  label,
  accessibilityLabel,
  emptyText,
  isEmpty,
  onPress,
  disabled,
  children,
  testID,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      <View style={styles.header}>
        <AppText style={styles.label}>{label}</AppText>
        <Ionicons name="pencil" size={iconSizes.sm} color={colors.onPrimary} />
      </View>
      {isEmpty ? (
        <AppText weight="bold" style={styles.empty}>
          {emptyText}
        </AppText>
      ) : (
        children
      )}
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  container: {
    gap: spacing.sm,
    minHeight: 44,
  },
  empty: {
    color: colors.onPrimary,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.onPrimary,
    fontSize: typography.fontSizes.sm,
    ...typography.weight.semibold,
  },
}));
