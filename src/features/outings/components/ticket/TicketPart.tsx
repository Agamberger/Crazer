import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/components';
import { usePlayback } from '@/shared/hooks';
import { makeStyles, mix, opacity } from '@/shared/theme';
import { followKeyframes } from '@/shared/utils/keyframes';
import { useFillAnimation } from '../../hooks/useFillAnimation';
import { DashedLine } from './DashedLine';

/** Share of the empty color in the filling of something not complete yet: text stays readable. */
export const PARTIAL_FILL_LIGHTNESS = 0.7;

const BUMP_DURATION_MS = 400;
const BUMP = [
  { at: 0, value: 0 },
  { at: 0.35, value: 6 },
  { at: 0.68, value: -4 },
  { at: 1, value: 0 },
];

/** A tappable part of the ticket: empty and dashed, or filled with its content. */
export interface TicketPartData {
  id: string;
  label: string;
  /** What it holds, read after the label (« à choisir » when empty). */
  summary: string;
  isFilled: boolean;
  /** How much of it is filled (0 to 1), when it can be partly so; its content is then shown. */
  share?: number;
  isCurrent: boolean;
  /** Where the current part is marked; only the parts with a `share` are otherwise, at the bottom. */
  markerPosition?: 'top' | 'bottom';
  /** Shape of the empty slot. */
  emptyShape: 'circle' | 'square';
  content: React.ReactNode;
  /** Times something was received or lost: the part bumps each time. */
  landings?: number;
  /** Gives access to the part, for what flies to it. */
  viewRef?: (view: React.ComponentRef<typeof View> | null) => void;
  onPress: () => void;
}

export interface TicketPartProps {
  part: TicketPartData;
  hasSeparator: boolean;
  disabled: boolean;
}

export const TicketPart: React.FC<TicketPartProps> = ({ part, hasSeparator, disabled }) => {
  const styles = useStyles();
  const { isFilled, isCurrent, share, markerPosition } = part;
  const isMarked = isCurrent && (share !== undefined || markerPosition !== undefined);
  const isPartial = share !== undefined && !isFilled;
  const bump = usePlayback(part.landings ?? 0, { durationMs: BUMP_DURATION_MS });
  const fill = useFillAnimation(share ?? (isFilled ? 1 : 0));

  return (
    <Animated.View
      ref={part.viewRef}
      style={[styles.container, { transform: [{ translateY: followKeyframes(bump, BUMP) }] }]}
    >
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
        <Animated.View
          style={[styles.fill, isPartial && styles.fillPartial, { transform: [{ scaleY: fill }] }]}
        />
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
          numberOfLines={1}
          style={[
            styles.label,
            (isCurrent || isPartial) && styles.labelCurrent,
            isFilled && styles.labelFilled,
          ]}
        >
          {part.label}
        </AppText>
        <View style={styles.content}>
          {isFilled || isPartial ? (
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
        {isMarked ? (
          <View
            style={[
              styles.marker,
              markerPosition === 'top' && styles.markerTop,
              isFilled && styles.markerFilled,
            ]}
          />
        ) : null}
      </TouchableOpacity>
    </Animated.View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  container: {
    flex: 1,
    flexDirection: 'row',
    minWidth: 0,
  },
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
  fillPartial: {
    backgroundColor: mix(colors.primary, colors.surfaceLight, PARTIAL_FILL_LIGHTNESS),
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
  /** Under the part whose content is on screen. */
  marker: {
    backgroundColor: colors.textPrimary,
    borderRadius: 2,
    bottom: 4,
    height: 3,
    position: 'absolute',
    width: 28,
  },
  markerFilled: {
    backgroundColor: colors.onPrimary,
  },
  markerTop: {
    bottom: undefined,
    top: 4,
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
