import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, StyleProp, View, ViewStyle } from 'react-native';
import { usePop } from '@/shared/hooks';
import { ILLUSTRATION_COLORS, makeStyles, radii } from '@/shared/theme';

const { ink, wishes } = ILLUSTRATION_COLORS;

export interface LeaderBadgeProps {
  /** A flame on a moment, a crown on a wish or a place. */
  icon?: 'flame' | 'crown';
  style?: StyleProp<ViewStyle>;
}

/** Over the only choice in the lead. */
export const LeaderBadge: React.FC<LeaderBadgeProps> = ({ icon = 'flame', style }) => {
  const styles = useStyles();
  const scale = usePop(true, { onMount: true });
  return (
    <View style={[styles.position, style]} pointerEvents="none" testID="leader-badge">
      <Animated.View style={[styles.badge, { transform: [{ scale }] }]}>
        {icon === 'crown' ? (
          <MaterialCommunityIcons name="crown" size={15} color={wishes.bar} />
        ) : (
          <Ionicons name="flame" size={14} color={wishes.bar} />
        )}
      </Animated.View>
    </View>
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
    width: 24,
  },
  position: {
    position: 'absolute',
  },
}));
