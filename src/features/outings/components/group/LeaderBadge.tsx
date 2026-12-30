import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { usePop } from '@/shared/hooks';
import { ILLUSTRATION_COLORS, makeStyles, radii } from '@/shared/theme';

const { ink, wishes } = ILLUSTRATION_COLORS;

/** Flame over the only moment in the lead. */
export const LeaderBadge: React.FC<{ style?: StyleProp<ViewStyle> }> = ({ style }) => {
  const styles = useStyles();
  const scale = usePop(true, { onMount: true });
  return (
    <Animated.View
      style={[styles.badge, style, { transform: [{ scale }] }]}
      pointerEvents="none"
      testID="leader-badge"
    >
      <Ionicons name="flame" size={14} color={wishes.bar} />
    </Animated.View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  badge: {
    alignItems: 'center',
    backgroundColor: ink,
    borderColor: colors.background,
    borderRadius: radii.full,
    borderWidth: 2,
    height: 24,
    justifyContent: 'center',
    position: 'absolute',
    width: 24,
  },
}));
