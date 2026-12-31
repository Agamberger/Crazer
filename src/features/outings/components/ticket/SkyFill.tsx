import React from 'react';
import { StyleSheet, View } from 'react-native';
import { DayMoment } from '../../types/creation';
import { MOMENT_ILLUSTRATIONS } from '../../utils/illustrationUtils';
import { DAY_MOMENTS } from '../../utils/momentUtils';

/** Fills its parent with the sky of a day: one band of color per moment, in order. */
export const SkyFill: React.FC<{ moments: ReadonlyArray<DayMoment> }> = ({ moments }) => (
  <View style={styles.fill} pointerEvents="none">
    {DAY_MOMENTS.filter(({ value }) => moments.includes(value)).map(({ value }) => (
      <View
        key={value}
        style={[styles.band, { backgroundColor: MOMENT_ILLUSTRATIONS[value].color }]}
      />
    ))}
  </View>
);

const styles = StyleSheet.create({
  band: {
    flex: 1,
  },
  fill: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    flexDirection: 'row',
  },
});
