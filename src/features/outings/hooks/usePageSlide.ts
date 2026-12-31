import { Animated, Easing, ViewStyle } from 'react-native';
import { usePlayback } from '@/shared/hooks';
import { followKeyframes } from '@/shared/utils/keyframes';

const DURATION_MS = 320;
const DISTANCE = 46;
const easing = Easing.bezier(0.2, 0.8, 0.3, 1);

/**
 * Slides a page in when it takes the place of another one.
 * @param page name of the page on screen.
 * @param isGoingBack it comes from the left, as something already seen.
 * @returns style of the element that holds the pages.
 */
export const usePageSlide = (
  page: string,
  isGoingBack: boolean,
): Animated.WithAnimatedValue<ViewStyle> => {
  const clock = usePlayback(page, { durationMs: DURATION_MS });
  const fromTo = (start: number, end: number) =>
    followKeyframes(clock, [
      { at: 0, value: start },
      { at: 1, value: end, easing },
    ]);
  return {
    opacity: fromTo(0, 1),
    transform: [{ translateX: fromTo(isGoingBack ? -DISTANCE : DISTANCE, 0) }],
  };
};
