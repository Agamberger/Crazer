import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { AppText } from '@/shared/components';
import { useReducedMotion } from '@/shared/hooks';
import { makeStyles, typography } from '@/shared/theme';

const THUD_DURATION_MS = 400;

export interface TicketStampProps {
  label: string;
  /** Smaller, when it is part of the ticket instead of covering it. */
  isCompact?: boolean;
  /** Time before it lands, while the ticket unfolds. */
  delay?: number;
  testID: string;
}

/** Words stamped on the ticket, which land with a thud. */
export const TicketStamp: React.FC<TicketStampProps> = ({
  label,
  isCompact = false,
  delay = 0,
  testID,
}) => {
  const styles = useStyles();
  const isReduced = useReducedMotion();
  const progress = useRef(new Animated.Value(isReduced ? 1 : 0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: isReduced ? 0 : THUD_DURATION_MS,
      delay: isReduced ? 0 : delay,
      easing: Easing.bezier(0.3, 1.3, 0.5, 1),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [progress, isReduced, delay]);

  const opacity = progress.interpolate({
    inputRange: [0, 0.6],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '-9deg'] });
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] });

  return (
    <Animated.View
      style={[
        styles.stamp,
        isCompact && styles.stampCompact,
        { opacity, transform: [{ rotate }, { scale }] },
      ]}
      accessibilityLiveRegion="assertive"
      testID={testID}
    >
      <AppText variant="h1" style={[styles.text, isCompact && styles.textCompact]}>
        {label}
      </AppText>
    </Animated.View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  stamp: {
    backgroundColor: colors.primary,
    borderColor: colors.onPrimary,
    borderRadius: 18,
    borderWidth: 6,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  stampCompact: {
    borderRadius: 12,
    borderWidth: 4,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  text: {
    color: colors.onPrimary,
    fontSize: typography.fontSizes.display + 8,
    lineHeight: typography.fontSizes.display + 14,
  },
  textCompact: {
    fontSize: 24,
    lineHeight: 30,
  },
}));
