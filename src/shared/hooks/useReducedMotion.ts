import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Last known setting, so that a screen opened later does not start with an animation. */
let lastKnown = false;

/** @returns whether the user asked the system for less motion; follows the setting live. */
export const useReducedMotion = (): boolean => {
  const [isReduced, setIsReduced] = useState(lastKnown);

  useEffect(() => {
    let isActive = true;
    const update = (value: boolean) => {
      lastKnown = value;
      if (isActive) setIsReduced(value);
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(update)
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => {
      isActive = false;
      subscription?.remove();
    };
  }, []);

  return isReduced;
};
