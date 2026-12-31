import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { ILLUSTRATION_COLORS } from '@/shared/theme';
import { followKeyframes } from '@/shared/utils/keyframes';

const { sky, wishes } = ILLUSTRATION_COLORS;
const COLORS = [
  wishes.walk,
  sky.morning,
  wishes.concert,
  sky.afternoon,
  wishes.restaurant,
  sky.evening,
];

/** A few sparks around the centre of an element that jumps; invisible once `clock` is at 1. */
export const Sparks: React.FC<{ clock: Animated.Value }> = ({ clock }) => (
  <View style={styles.centre} pointerEvents="none" aria-hidden>
    {COLORS.map((color, index) => (
      <View key={color} style={[styles.ray, { transform: [{ rotate: `${index * 60 + 15}deg` }] }]}>
        <Animated.View
          style={[
            styles.spark,
            {
              backgroundColor: color,
              opacity: followKeyframes(clock, [
                { at: 0.2, value: 0 },
                { at: 0.45, value: 1 },
                { at: 1, value: 0 },
              ]),
              transform: [
                {
                  translateY: followKeyframes(clock, [
                    { at: 0.2, value: -26 },
                    { at: 1, value: -62 },
                  ]),
                },
              ],
            },
          ]}
        />
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  centre: {
    height: 0,
    left: '50%',
    position: 'absolute',
    top: '50%',
    width: 0,
  },
  ray: {
    height: 0,
    position: 'absolute',
    width: 0,
  },
  spark: {
    borderRadius: 3,
    height: 11,
    left: -2.5,
    position: 'absolute',
    top: -5.5,
    width: 5,
  },
});
