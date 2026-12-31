import React from 'react';
import { Animated, Easing, View } from 'react-native';
import { ILLUSTRATION_COLORS, makeStyles } from '@/shared/theme';
import { followKeyframes } from '@/shared/utils/keyframes';
import { SendingClocks } from '../../types/sending';
import { SEAT_SIZE } from '../../utils/sendingPlan';

const EASE_OUT = Easing.out(Easing.ease);
const { sky, wishes } = ILLUSTRATION_COLORS;
const RAY_COLORS = [
  wishes.walk,
  wishes.bar,
  wishes.games,
  sky.afternoon,
  wishes.restaurant,
  sky.evening,
];

export interface SeatImpactProps {
  /** When the ticket arrives. */
  landing: number;
  clocks: SendingClocks;
}

/** What bursts around the face when it gets its ticket: a ring, and rays of color. */
export const SeatImpact: React.FC<SeatImpactProps> = ({ landing, clocks }) => {
  const styles = useStyles();
  const start = landing - 0.01;
  return (
    <>
      <Animated.View
        style={[
          styles.ring,
          {
            opacity: followKeyframes(clocks.flight, [
              { at: start - 0.01, value: 0 },
              { at: start, value: 1 },
              { at: start + 0.6, value: 0, easing: EASE_OUT },
            ]),
            transform: [
              {
                scale: followKeyframes(clocks.flight, [
                  { at: start, value: 0.95 },
                  { at: start + 0.6, value: 1.6, easing: EASE_OUT },
                ]),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.rays,
          {
            opacity: followKeyframes(clocks.flight, [
              { at: start, value: 0 },
              { at: start + 0.15, value: 1 },
              { at: start + 0.5, value: 0 },
            ]),
            transform: [
              {
                scale: followKeyframes(clocks.flight, [
                  { at: start, value: 0.5 },
                  { at: start + 0.5, value: 1.15, easing: EASE_OUT },
                ]),
              },
            ],
          },
        ]}
      >
        {RAY_COLORS.map((color, ray) => (
          <View
            key={color}
            style={[
              styles.ray,
              {
                backgroundColor: color,
                transform: [{ rotate: `${ray * 60 + 17}deg` }, { translateY: -54 }],
              },
            ]}
          />
        ))}
      </Animated.View>
    </>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  ray: {
    borderRadius: 3,
    height: 11,
    left: -2.5,
    position: 'absolute',
    top: -5.5,
    width: 5,
  },
  rays: {
    height: 0,
    left: SEAT_SIZE / 2,
    position: 'absolute',
    top: SEAT_SIZE / 2,
    width: 0,
  },
  ring: {
    borderColor: colors.primary,
    borderRadius: SEAT_SIZE / 2,
    borderWidth: 4,
    height: SEAT_SIZE,
    left: 0,
    position: 'absolute',
    top: 0,
    width: SEAT_SIZE,
  },
}));
