import React from 'react';
import { View } from 'react-native';
import { makeStyles } from '@/shared/theme';

export interface EmptySlotProps {
  shape: 'circle' | 'square';
  isCurrent: boolean;
}

/** Dashed place of what a part of the ticket will hold. */
export const EmptySlot: React.FC<EmptySlotProps> = ({ shape, isCurrent }) => {
  const styles = useStyles();
  return (
    <View
      style={[
        styles.slot,
        shape === 'square' && styles.slotSquare,
        isCurrent && styles.slotCurrent,
      ]}
    />
  );
};

export interface CurrentMarkProps {
  position: 'top' | 'bottom';
  /** The part is full: the mark lies on its color. */
  isOnFill: boolean;
}

/** Line on the part of the ticket whose content is on screen. */
export const CurrentMark: React.FC<CurrentMarkProps> = ({ position, isOnFill }) => {
  const styles = useStyles();
  return (
    <View
      style={[
        styles.mark,
        position === 'top' ? styles.markTop : styles.markBottom,
        isOnFill && styles.markOnFill,
      ]}
    />
  );
};

const useStyles = makeStyles(({ colors }) => ({
  mark: {
    backgroundColor: colors.textPrimary,
    borderRadius: 2,
    height: 3,
    position: 'absolute',
    width: 28,
  },
  markBottom: {
    bottom: 4,
  },
  markOnFill: {
    backgroundColor: colors.onPrimary,
  },
  markTop: {
    top: 4,
  },
  slot: {
    borderColor: colors.textSecondary,
    borderRadius: 13,
    borderStyle: 'dashed',
    borderWidth: 2,
    height: 26,
    opacity: 0.55,
    width: 26,
  },
  slotCurrent: {
    opacity: 1,
  },
  slotSquare: {
    borderRadius: 9,
  },
}));
