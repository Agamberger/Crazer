import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated } from 'react-native';
import { useSwing } from '@/shared/hooks';
import { makeStyles, useTheme } from '@/shared/theme';
import { IconName } from './types';

export interface AvatarBadgeProps {
  icon: IconName;
  /** In the color of the theme. */
  isHighlighted: boolean;
  /** `sm` for a face of the size of a list row. */
  size?: 'sm' | 'md';
}

const BADGE_SIZES = {
  sm: {
    icon: 13,
    box: { borderRadius: 8, borderWidth: 2, bottom: -4, height: 24, right: -6, width: 24 },
  },
  md: {
    icon: 17,
    box: { borderRadius: 10, borderWidth: 3, bottom: -5, height: 32, right: -5, width: 32 },
  },
} as const;

/** At the corner of an `Avatar`; it swings like a bell when it changes. */
export const AvatarBadge: React.FC<AvatarBadgeProps> = ({ icon, isHighlighted, size = 'md' }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const rotate = useSwing(icon);
  return (
    <Animated.View
      style={[
        styles.badge,
        BADGE_SIZES[size].box,
        isHighlighted && styles.highlighted,
        { transform: [{ rotate }] },
      ]}
    >
      <Ionicons
        name={icon}
        size={BADGE_SIZES[size].icon}
        color={isHighlighted ? colors.onPrimary : colors.background}
      />
    </Animated.View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  badge: {
    alignItems: 'center',
    backgroundColor: colors.textPrimary,
    borderColor: colors.background,
    justifyContent: 'center',
    position: 'absolute',
  },
  highlighted: {
    backgroundColor: colors.primary,
  },
}));
