import { Animated } from 'react-native';
import { followAngle } from '../utils/keyframes';
import { usePlayback } from './usePlayback';

const SWING_DURATION_MS = 700;
const SWING = [
  { at: 0, value: 0 },
  { at: 0.2, value: 22 },
  { at: 0.4, value: -18 },
  { at: 0.6, value: 12 },
  { at: 0.8, value: -6 },
  { at: 1, value: 0 },
];

/**
 * Swings like a bell. Nothing plays when the element appears, nor when reduced motion is on.
 * @param trigger plays the movement each time it changes.
 * @returns angle to apply to the element, as `rotate`.
 */
export const useSwing = (
  trigger: string | number | boolean,
): Animated.AnimatedInterpolation<string> =>
  followAngle(usePlayback(trigger, { durationMs: SWING_DURATION_MS }), SWING);
