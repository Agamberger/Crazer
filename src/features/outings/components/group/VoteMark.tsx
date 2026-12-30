import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated } from 'react-native';
import { AppText } from '@/shared/components';
import { usePop } from '@/shared/hooks';
import { ILLUSTRATION_COLORS, makeStyles, radii, useTheme } from '@/shared/theme';

export interface VoteMarkProps {
  isChecked: boolean;
  /** Shown instead of the check. */
  label?: string;
  /** Color of the line under it, when it has one of its own. */
  lineColor: string | null;
}

/** At the end of a line: a check, or its number, once chosen; a dashed « + » before. */
export const VoteMark: React.FC<VoteMarkProps> = ({ isChecked, label, lineColor }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const scale = usePop(isChecked);
  const { ink } = ILLUSTRATION_COLORS;
  const emptyColor = lineColor ? ink : colors.primaryText;
  const filled = lineColor
    ? { back: ink, front: lineColor }
    : { back: colors.primary, front: colors.onPrimary };
  return (
    <Animated.View
      style={[
        styles.mark,
        isChecked
          ? { backgroundColor: filled.back, borderColor: filled.back }
          : [styles.empty, { borderColor: emptyColor }],
        { transform: [{ scale }] },
      ]}
    >
      {isChecked && label ? (
        <AppText weight="bold" style={[styles.label, { color: filled.front }]}>
          {label}
        </AppText>
      ) : (
        <Ionicons
          name={isChecked ? 'checkmark' : 'add'}
          size={17}
          color={isChecked ? filled.front : emptyColor}
        />
      )}
    </Animated.View>
  );
};

const useStyles = makeStyles(() => ({
  empty: {
    borderStyle: 'dashed',
  },
  label: {
    fontSize: 14,
    lineHeight: 18,
  },
  mark: {
    alignItems: 'center',
    borderRadius: radii.full,
    borderWidth: 2,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
}));
