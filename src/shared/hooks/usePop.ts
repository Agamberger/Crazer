import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { useReducedMotion } from './useReducedMotion';

export const POP_DURATION_MS = 280;

export interface PopOptions {
  /** Also plays when the element appears already active. */
  onMount?: boolean;
}

/**
 * Small bounce that confirms a choice. Nothing moves when reduced motion is on.
 * @param isActive plays each time it becomes true.
 * @returns scale to apply to the element.
 */
export const usePop = (isActive: boolean, { onMount = false }: PopOptions = {}): Animated.Value => {
  const isReduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const wasActive = useRef(isActive && !onMount);

  useEffect(() => {
    const shouldPlay = isActive && !wasActive.current && !isReduced;
    wasActive.current = isActive;
    if (!shouldPlay) return undefined;
    scale.setValue(0.8);
    const beat = (toValue: number, share: number) =>
      Animated.timing(scale, {
        toValue,
        duration: POP_DURATION_MS * share,
        easing: Easing.out(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
      });
    const animation = Animated.sequence([beat(1.1, 0.6), beat(1, 0.4)]);
    animation.start();
    return () => {
      animation.stop();
      scale.setValue(1);
    };
  }, [isActive, isReduced, scale]);

  return scale;
};
