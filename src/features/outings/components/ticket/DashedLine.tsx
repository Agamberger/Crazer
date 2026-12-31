import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

export interface DashedLineProps {
  color: string;
  orientation: 'horizontal' | 'vertical';
  /** Number of dashes, spread over the whole length. */
  count: number;
  style?: StyleProp<ViewStyle>;
}

/** Dashes drawn one by one: a dashed border on a single side is not reliable on Android. */
export const DashedLine: React.FC<DashedLineProps> = ({ color, orientation, count, style }) => (
  <View
    pointerEvents="none"
    style={[orientation === 'horizontal' ? styles.row : styles.column, style]}
  >
    {Array.from({ length: count }, (_dash, index) => (
      <View
        key={index}
        style={[
          orientation === 'horizontal' ? styles.horizontalDash : styles.verticalDash,
          { backgroundColor: color },
        ]}
      />
    ))}
  </View>
);

const styles = StyleSheet.create({
  column: {
    justifyContent: 'space-between',
    width: 2,
  },
  horizontalDash: {
    height: 2,
    width: 6,
  },
  row: {
    flexDirection: 'row',
    height: 2,
    justifyContent: 'space-between',
  },
  verticalDash: {
    height: 6,
    width: 2,
  },
});
