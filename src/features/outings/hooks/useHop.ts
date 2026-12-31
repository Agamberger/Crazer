import { useMemo } from 'react';
import { Animated, Easing, ViewStyle } from 'react-native';
import { usePlayback } from '@/shared/hooks';
import { followAngle, followKeyframes, Keyframe } from '@/shared/utils/keyframes';

export const HOP_DURATION_MS = 560;

const easing = Easing.out(Easing.ease);
const eased = (...stops: ReadonlyArray<readonly [at: number, value: number]>): Keyframe[] =>
  stops.map(([at, value]) => ({ at, value, easing }));

const HOP = {
  translateY: eased([0, 0], [0.16, 0], [0.44, -22], [0.7, 0], [0.86, -4], [1, 0]),
  scaleX: eased([0, 1], [0.16, 1.2], [0.44, 0.92], [0.7, 1.14], [1, 1]),
  scaleY: eased([0, 1], [0.16, 0.78], [0.44, 1.1], [0.7, 0.86], [1, 1]),
};
const SHRINK = {
  scale: eased([0, 1], [0.3, 0.78], [0.65, 1.05], [1, 1]),
  rotate: eased([0, 0], [0.3, -10], [0.65, 6], [1, 0]),
};

export interface Hop {
  /** Goes from 0 to 1 while the element moves. */
  clock: Animated.Value;
  transform: Animated.WithAnimatedValue<ViewStyle>['transform'];
}

/**
 * Makes an element jump when it is chosen, and shrink back when it no longer is.
 * @param delayMs wait before moving, for elements that move one after another.
 */
export const useHop = (isSelected: boolean, delayMs = 0): Hop => {
  const clock = usePlayback(isSelected, { durationMs: HOP_DURATION_MS, delayMs });
  return useMemo(
    () => ({
      clock,
      transform: isSelected
        ? [
            { translateY: followKeyframes(clock, HOP.translateY) },
            { scaleX: followKeyframes(clock, HOP.scaleX) },
            { scaleY: followKeyframes(clock, HOP.scaleY) },
          ]
        : [
            { scale: followKeyframes(clock, SHRINK.scale) },
            { rotate: followAngle(clock, SHRINK.rotate) },
          ],
    }),
    [clock, isSelected],
  );
};
