import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Platform } from 'react-native';
import { useReducedMotion } from '@/shared/hooks';

export const UNFOLD_DURATION_MS = 420;

export interface Unfold {
  /** Goes on the element that unfolds, inside a parent that hides what overflows. */
  onLayout: (event: LayoutChangeEvent) => void;
  opacity: number;
  translateY: Animated.AnimatedInterpolation<number>;
}

/**
 * Unfolds an element upwards when it appears. Shown at once when reduced motion is on.
 * @param foldedHeight height already visible at the start.
 */
export const useUnfold = (foldedHeight: number): Unfold => {
  const isReduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  const [height, setHeight] = useState<number | null>(null);
  const isMeasured = height !== null;

  useEffect(() => {
    if (!isMeasured) return undefined;
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: isReduced ? 0 : UNFOLD_DURATION_MS,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [isMeasured, isReduced, progress]);

  return {
    onLayout: ({ nativeEvent }) => {
      const measured = nativeEvent.layout.height;
      setHeight((current) => current ?? measured);
    },
    opacity: isMeasured ? 1 : 0,
    translateY: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [Math.max(0, (height ?? 0) - foldedHeight), 0],
    }),
  };
};
