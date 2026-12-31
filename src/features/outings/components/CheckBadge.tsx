import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { makeStyles, radii, useTheme } from '@/shared/theme';

export interface CheckBadgeProps {
  /** Diameter, ring included. */
  size: number;
  iconSize: number;
  /** Fill and check; the main color of the theme by default. */
  tint?: { fill: string; check: string };
  /** Color of the ring that cuts the badge out of what it lies on. */
  ringColor?: string;
  style?: StyleProp<ViewStyle>;
}

/** Round check over something chosen. */
export const CheckBadge: React.FC<CheckBadgeProps> = ({
  size,
  iconSize,
  tint,
  ringColor,
  style,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.badge,
        { height: size, width: size, backgroundColor: tint?.fill ?? colors.primary },
        ringColor !== undefined && [styles.ring, { borderColor: ringColor }],
        style,
      ]}
      pointerEvents="none"
    >
      <Ionicons name="checkmark" size={iconSize} color={tint?.check ?? colors.onPrimary} />
    </View>
  );
};

const useStyles = makeStyles(() => ({
  badge: {
    alignItems: 'center',
    borderRadius: radii.full,
    justifyContent: 'center',
  },
  ring: {
    borderWidth: 3,
  },
}));
