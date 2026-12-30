import { useEffect, useLayoutEffect, useRef } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { useReducedMotion } from './useReducedMotion';

export interface PlaybackOptions {
  durationMs: number;
  delayMs?: number;
}

/**
 * Clock of a short movement that starts and ends at rest, to follow with `followKeyframes`.
 * Nothing plays when the element appears, nor when reduced motion is on.
 * @param trigger plays the movement each time it changes.
 * @returns clock from 0 to 1, at 1 when nothing plays.
 */
export const usePlayback = (
  trigger: string | number | boolean,
  { durationMs, delayMs = 0 }: PlaybackOptions,
): Animated.Value => {
  const isReduced = useReducedMotion();
  const clock = useRef(new Animated.Value(1)).current;
  const lastTrigger = useRef(trigger);
  const isPending = useRef(false);

  // Before the screen is painted: the element is never seen at rest first.
  useLayoutEffect(() => {
    const hasChanged = lastTrigger.current !== trigger;
    lastTrigger.current = trigger;
    if (!hasChanged || isReduced) return;
    isPending.current = true;
    clock.setValue(0);
  }, [trigger, isReduced, clock]);

  // In a next task: views removed by this change are still attached to the clock until then, and the
  // native driver fails on them.
  useEffect(() => {
    if (!isPending.current) return undefined;
    isPending.current = false;
    const animation = Animated.timing(clock, {
      toValue: 1,
      duration: durationMs,
      delay: delayMs,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });
    const start = setTimeout(() => animation.start(), 0);
    return () => {
      clearTimeout(start);
      animation.stop();
      clock.setValue(1);
    };
  }, [trigger, isReduced, clock, durationMs, delayMs]);

  return clock;
};
