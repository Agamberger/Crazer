import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import { useReducedMotion } from '@/shared/hooks';

export interface SlidingLineProps {
  top: number;
  /** Slides to its place; else it is simply put there. */
  isAnimated: boolean;
  onHeight: (height: number) => void;
  children: React.ReactNode;
}

/** A line placed at a distance from the top of its list, which slides when that changes. */
export const SlidingLine: React.FC<SlidingLineProps> = ({
  top,
  isAnimated,
  onHeight,
  children,
}) => {
  const isReduced = useReducedMotion();
  const translateY = useRef(new Animated.Value(top)).current;
  const wasAnimated = useRef(false);

  useEffect(() => {
    const canSlide = wasAnimated.current && isAnimated && !isReduced;
    wasAnimated.current = isAnimated;
    if (!canSlide) {
      translateY.setValue(top);
      return undefined;
    }
    const animation = Animated.spring(translateY, {
      toValue: top,
      friction: 7,
      tension: 50,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [top, isAnimated, isReduced, translateY]);

  return (
    <Animated.View
      style={[styles.line, { transform: [{ translateY }] }]}
      onLayout={({ nativeEvent }) => onHeight(nativeEvent.layout.height)}
    >
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  line: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
