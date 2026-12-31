import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { useReducedMotion } from '@/shared/hooks';

const FILL_DURATION_MS = 320;

/**
 * Follows a share of something that fills up. It jumps to its value when reduced motion is on.
 * @param share between 0 (empty) and 1 (full).
 * @returns vertical scale to apply to the filling, from its bottom.
 */
export const useFillAnimation = (share: number): Animated.Value => {
  const isReduced = useReducedMotion();
  const fill = useRef(new Animated.Value(share)).current;

  useEffect(() => {
    const animation = Animated.timing(fill, {
      toValue: share,
      duration: isReduced ? 0 : FILL_DURATION_MS,
      easing: Easing.out(Easing.ease),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [fill, share, isReduced]);

  return fill;
};
