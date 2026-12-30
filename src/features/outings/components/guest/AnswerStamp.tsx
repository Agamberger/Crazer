import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { AppText } from '@/shared/components';
import { useReducedMotion } from '@/shared/hooks';
import { makeStyles, typography } from '@/shared/theme';
import { StampedResponse } from '../../hooks/useGuestAnswer';

const THUD_DURATION_MS = 400;

const STAMP_LABELS: Record<StampedResponse, string> = {
  accepted: 'Je viens',
  maybe: 'Peut-être',
};

/** The answer, stamped on the ticket once it is saved. */
export const AnswerStamp: React.FC<{ response: StampedResponse }> = ({ response }) => {
  const styles = useStyles();
  const isReduced = useReducedMotion();
  const progress = useRef(new Animated.Value(isReduced ? 1 : 0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: isReduced ? 0 : THUD_DURATION_MS,
      easing: Easing.bezier(0.3, 1.3, 0.5, 1),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [progress, isReduced]);

  return (
    <View style={styles.overlay} pointerEvents="none">
      <Animated.View
        style={[
          styles.stamp,
          {
            opacity: progress.interpolate({
              inputRange: [0, 0.6],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
            transform: [
              {
                rotate: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['-20deg', '-9deg'],
                }),
              },
              { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) },
            ],
          },
        ]}
        accessibilityLiveRegion="assertive"
        testID="answer-stamp"
      >
        <AppText variant="h1" style={styles.text}>
          {STAMP_LABELS[response]}
        </AppText>
      </Animated.View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  overlay: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  stamp: {
    backgroundColor: colors.primary,
    borderColor: colors.onPrimary,
    borderRadius: 18,
    borderWidth: 6,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  text: {
    color: colors.onPrimary,
    fontSize: typography.fontSizes.display + 8,
    lineHeight: typography.fontSizes.display + 14,
  },
}));
