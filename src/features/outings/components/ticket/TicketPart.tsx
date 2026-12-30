import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { useReducedMotion } from '@/shared/hooks';
import { makeStyles, opacity } from '@/shared/theme';
import { DashedLine } from './DashedLine';

const FILL_DURATION_MS = 320;

/** A tappable part of the ticket: empty and dashed, or filled with its content. */
export interface TicketPartData {
  id: string;
  label: string;
  /** What it holds, read after the label (« à choisir » when empty). */
  summary: string;
  isFilled: boolean;
  isCurrent: boolean;
  /** Shape of the empty slot. */
  emptyShape: 'circle' | 'square';
  content: React.ReactNode;
  onPress: () => void;
}

export interface TicketPartProps {
  part: TicketPartData;
  hasSeparator: boolean;
  disabled: boolean;
}

export const TicketPart: React.FC<TicketPartProps> = ({ part, hasSeparator, disabled }) => {
  const styles = useStyles();
  const isReduced = useReducedMotion();
  const { isFilled, isCurrent } = part;
  const fill = useRef(new Animated.Value(isFilled ? 1 : 0)).current;

  useEffect(() => {
    const animation = Animated.timing(fill, {
      toValue: isFilled ? 1 : 0,
      duration: isReduced ? 0 : FILL_DURATION_MS,
      easing: Easing.out(Easing.ease),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [fill, isFilled, isReduced]);

  return (
    <TouchableOpacity
      style={styles.part}
      onPress={part.onPress}
      disabled={disabled}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={`${part.label} : ${part.summary}`}
      accessibilityState={{ selected: isCurrent, disabled }}
      testID={`ticket-${part.id}`}
    >
      <Animated.View style={[styles.fill, { transform: [{ scaleY: fill }] }]} />
      {hasSeparator ? (
        <DashedLine
          color={styles.separatorColor.color}
          orientation="vertical"
          count={6}
          style={styles.separator}
        />
      ) : null}
      <AppText
        variant="label"
        weight="bold"
        style={[styles.label, isCurrent && styles.labelCurrent, isFilled && styles.labelFilled]}
      >
        {part.label}
      </AppText>
      <View style={styles.content}>
        {isFilled ? (
          part.content
        ) : (
          <View
            style={[
              styles.slot,
              part.emptyShape === 'square' && styles.slotSquare,
              isCurrent && styles.slotCurrent,
            ]}
          />
        )}
      </View>
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  content: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 28,
  },
  fill: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    backgroundColor: colors.primary,
    transformOrigin: 'bottom',
  },
  label: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 16,
  },
  labelCurrent: {
    color: colors.textPrimary,
  },
  labelFilled: {
    color: colors.onPrimary,
  },
  part: {
    alignItems: 'center',
    flex: 1,
    gap: 5,
    justifyContent: 'center',
    minWidth: 0,
  },
  separator: {
    bottom: 3,
    left: 0,
    position: 'absolute',
    top: 3,
  },
  separatorColor: {
    color: colors.background,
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
