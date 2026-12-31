import React from 'react';
import { View } from 'react-native';
import { makeStyles, spacing, useTheme } from '@/shared/theme';
import { DashedLine, DashedLineProps } from './DashedLine';

const DEFAULT_NOTCH_SIZE = 22;

export interface PerforationProps extends Pick<DashedLineProps, 'orientation' | 'count'> {
  /** Diameter of the half circles cut in the edges of the ticket. */
  notchSize?: number;
}

/** Where a ticket is torn: dashes between two notches. It takes no room between both parts. */
export const Perforation: React.FC<PerforationProps> = ({
  orientation,
  count,
  notchSize = DEFAULT_NOTCH_SIZE,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const isHorizontal = orientation === 'horizontal';
  const overflow = -notchSize / 2;
  const notch = [
    styles.notch,
    { borderRadius: notchSize / 2, height: notchSize, width: notchSize },
    isHorizontal ? { top: overflow } : { left: overflow },
  ];
  return (
    <View style={isHorizontal ? styles.horizontal : styles.vertical} pointerEvents="none">
      <DashedLine
        color={colors.background}
        orientation={orientation}
        count={count}
        style={isHorizontal ? styles.horizontalLine : styles.verticalLine}
      />
      <View style={[notch, isHorizontal ? { left: overflow } : { top: overflow }]} />
      <View style={[notch, isHorizontal ? { right: overflow } : { bottom: overflow }]} />
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  horizontal: {
    height: 0,
    zIndex: 1,
  },
  horizontalLine: {
    left: spacing.md,
    position: 'absolute',
    right: spacing.md,
    top: -1,
  },
  notch: {
    backgroundColor: colors.background,
    position: 'absolute',
  },
  vertical: {
    width: 0,
    zIndex: 1,
  },
  verticalLine: {
    bottom: spacing.md,
    left: -1,
    position: 'absolute',
    top: spacing.md,
  },
}));
