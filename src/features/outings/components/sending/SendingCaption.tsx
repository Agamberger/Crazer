import React from 'react';
import { Animated, Easing, View } from 'react-native';
import { AppText } from '@/shared/components';
import { ILLUSTRATION_COLORS, makeStyles, typography } from '@/shared/theme';
import { followAngle, followKeyframes } from '@/shared/utils/keyframes';
import { CAPTION_HEIGHT } from '../../utils/sendingPlan';

const EASE_BURST = Easing.bezier(0.15, 0.8, 0.3, 1);
const EASE_TITLE = Easing.bezier(0.3, 1.5, 0.5, 1);
const { sky, wishes } = ILLUSTRATION_COLORS;

/** Confetti: place from the centre of the title, color and angle. */
const CONFETTI = [
  { x: -165, y: -240, angle: 20, color: wishes.restaurant },
  { x: -119, y: -290, angle: -30, color: sky.afternoon },
  { x: -69, y: -234, angle: 45, color: wishes.bar },
  { x: -9, y: -300, angle: 10, color: wishes.games },
  { x: 47, y: -246, angle: -20, color: wishes.picnic },
  { x: 101, y: -286, angle: 35, color: sky.evening },
  { x: 151, y: -230, angle: -45, color: wishes.walk },
  { x: -145, y: -160, angle: 12, color: wishes.bar },
  { x: 133, y: -154, angle: 60, color: wishes.restaurant },
];

export interface SendingCaptionProps {
  title: string;
  text: string;
  flight: Animated.Value;
  /** When the last ticket has landed. */
  landedAt: number;
}

/** « C’est envoyé ! », with a burst of confetti. */
export const SendingCaption: React.FC<SendingCaptionProps> = ({
  title,
  text,
  flight,
  landedAt,
}) => {
  const styles = useStyles();
  const appearing = (from: number, to: number) =>
    followKeyframes(flight, [
      { at: landedAt + 0.02, value: from },
      { at: landedAt + 0.47, value: to, easing: EASE_TITLE },
    ]);
  return (
    <View style={styles.container}>
      <View style={styles.burst} aria-hidden pointerEvents="none">
        {CONFETTI.map(({ x, y, angle, color }, index) => {
          const start = landedAt + 0.05 + (index % 4) * 0.03;
          const move = (from: number, to: number) => [
            { at: start, value: from },
            { at: start + 0.75, value: to, easing: EASE_BURST },
          ];
          return (
            <Animated.View
              key={index}
              style={[
                styles.confetti,
                {
                  backgroundColor: color,
                  opacity: followKeyframes(flight, [
                    { at: start, value: 0 },
                    { at: start + 0.09, value: 1 },
                  ]),
                  transform: [
                    { translateX: followKeyframes(flight, move(0, x)) },
                    { translateY: followKeyframes(flight, move(0, y)) },
                    { rotate: followAngle(flight, move(angle - 220, angle)) },
                    { scale: followKeyframes(flight, move(0.3, 1)) },
                  ],
                },
              ]}
            />
          );
        })}
      </View>
      <Animated.View
        style={{
          opacity: followKeyframes(flight, [
            { at: landedAt + 0.02, value: 0 },
            { at: landedAt + 0.2, value: 1 },
          ]),
          transform: [{ translateY: appearing(22, 0) }, { scale: appearing(0.8, 1) }],
        }}
        accessibilityLiveRegion="polite"
      >
        <AppText variant="h1" align="center" style={styles.title} testID="sending-title">
          {title}
        </AppText>
        <AppText color="secondary" align="center" style={styles.text}>
          {text}
        </AppText>
      </Animated.View>
    </View>
  );
};

const useStyles = makeStyles(() => ({
  burst: {
    height: 0,
    left: '50%',
    position: 'absolute',
    top: 20,
    width: 0,
  },
  confetti: {
    borderRadius: 4,
    height: 18,
    left: -6,
    position: 'absolute',
    top: -9,
    width: 12,
  },
  container: {
    bottom: 0,
    height: CAPTION_HEIGHT,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  text: {
    fontSize: typography.fontSizes.lg - 1,
    marginTop: 8,
  },
  title: {
    fontSize: 38,
    lineHeight: 44,
  },
}));
