import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, useWindowDimensions } from 'react-native';

export const SHEET_RISE_DURATION_MS = 260;

export interface SheetRiseAnimation {
  /** True while the sheet is shown or still going back down. */
  isMounted: boolean;
  /** Vertical offset of the sheet: the window height when hidden, 0 when shown. */
  translateY: Animated.AnimatedInterpolation<number>;
}

/**
 * Drives a sheet that rises from the bottom when `visible` becomes true and goes back down
 * before being unmounted when it becomes false.
 *
 * @param visible - whether the sheet should be shown
 * @returns whether to render the sheet and its animated vertical offset
 */
export const useSheetRiseAnimation = (visible: boolean): SheetRiseAnimation => {
  const { height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const [isMounted, setIsMounted] = useState(visible);

  useEffect(() => {
    if (visible) setIsMounted(true);
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: SHEET_RISE_DURATION_MS,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setIsMounted(false);
    });
    return () => animation.stop();
  }, [visible, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });
  return { isMounted, translateY };
};
