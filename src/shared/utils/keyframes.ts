import { Animated } from 'react-native';

/** Value reached at a given time; `easing` shapes the way there from the previous stop. */
export interface Keyframe {
  at: number;
  value: number;
  easing?: (progress: number) => number;
}

export interface SampledKeyframes {
  inputRange: number[];
  outputRange: number[];
}

const SAMPLES_PER_EASED_SEGMENT = 8;

/**
 * Turns eased keyframes into straight segments: the native driver does not support an easing
 * inside an interpolation.
 * @param keyframes in chronological order, at least two.
 */
export const sampleKeyframes = (keyframes: ReadonlyArray<Keyframe>): SampledKeyframes => {
  const [first, ...rest] = keyframes;
  const inputRange = [first.at];
  const outputRange = [first.value];
  rest.forEach(({ at, value, easing }, index) => {
    const from = keyframes[index];
    const samples = easing ? SAMPLES_PER_EASED_SEGMENT : 1;
    for (let sample = 1; sample <= samples; sample += 1) {
      const progress = sample / samples;
      inputRange.push(from.at + (at - from.at) * progress);
      outputRange.push(
        progress === 1 || !easing ? value : from.value + (value - from.value) * easing(progress),
      );
    }
  });
  return { inputRange, outputRange };
};

/** Number following the keyframes as the clock advances, still before the first and after the last. */
export const followKeyframes = (
  clock: Animated.Value,
  keyframes: ReadonlyArray<Keyframe>,
): Animated.AnimatedInterpolation<number> =>
  clock.interpolate({ ...sampleKeyframes(keyframes), extrapolate: 'clamp' });

/** Same as `followKeyframes`, for an angle in degrees. */
export const followAngle = (
  clock: Animated.Value,
  keyframes: ReadonlyArray<Keyframe>,
): Animated.AnimatedInterpolation<string> => {
  const { inputRange, outputRange } = sampleKeyframes(keyframes);
  return clock.interpolate({
    inputRange,
    outputRange: outputRange.map((angle) => `${angle}deg`),
    extrapolate: 'clamp',
  });
};
