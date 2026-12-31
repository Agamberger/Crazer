import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, TouchableOpacity, ViewStyle } from 'react-native';
import { AppText, IconName } from '@/shared/components';
import { iconSizes, makeStyles, opacity, radii, spacing, useTheme } from '@/shared/theme';

export interface AddWishTileProps {
  title: string;
  icon: IconName;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID: string;
}

/** Dashed tile after the ideas, to add one that is not there. */
export const AddWishTile: React.FC<AddWishTileProps> = ({
  title,
  icon,
  onPress,
  style,
  testID,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[styles.tile, style]}
      onPress={onPress}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={title}
      testID={testID}
    >
      <Ionicons name={icon} size={iconSizes.lg} color={colors.textSecondary} />
      <AppText weight="bold" color="secondary">
        {title}
      </AppText>
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  tile: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderStyle: 'dashed',
    borderWidth: 2,
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: 86,
  },
}));
