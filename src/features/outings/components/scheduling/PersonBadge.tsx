import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated } from 'react-native';
import { IconName } from '@/shared/components';
import { usePlayback } from '@/shared/hooks';
import { makeStyles, useTheme } from '@/shared/theme';
import { followAngle } from '@/shared/utils/keyframes';

const SWING_DURATION_MS = 700;
const SWING = [
  { at: 0, value: 0 },
  { at: 0.2, value: 22 },
  { at: 0.4, value: -18 },
  { at: 0.6, value: 12 },
  { at: 0.8, value: -6 },
  { at: 1, value: 0 },
];

export interface PersonBadgeProps {
  icon: IconName;
  /** In the color of the theme. */
  isHighlighted: boolean;
}

/** At the corner of a face; it swings like a bell when it changes. */
export const PersonBadge: React.FC<PersonBadgeProps> = ({ icon, isHighlighted }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const clock = usePlayback(icon, { durationMs: SWING_DURATION_MS });
  return (
    <Animated.View
      style={[
        styles.badge,
        isHighlighted && styles.highlighted,
        { transform: [{ rotate: followAngle(clock, SWING) }] },
      ]}
    >
      <Ionicons
        name={icon}
        size={17}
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
    borderRadius: 10,
    borderWidth: 3,
    bottom: -5,
    height: 32,
    justifyContent: 'center',
    position: 'absolute',
    right: -5,
    width: 32,
  },
  highlighted: {
    backgroundColor: colors.primary,
  },
}));
