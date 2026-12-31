import React from 'react';
import { Animated, Easing, View } from 'react-native';
import { makeStyles } from '@/shared/theme';
import { followAngle, followKeyframes } from '@/shared/utils/keyframes';
import { CARD_APPEARS_AT } from '../../utils/sendingPlan';

const TURN_STARTS_AT = 0.42;
const CARD_SCALE = 0.27;
const CRUMB_COUNT = 14;
const EASE_IN_OUT = Easing.inOut(Easing.ease);
const EASE_TURN = Easing.bezier(0.5, 0, 0.9, 0.6);
const CRUMBS = Array.from({ length: CRUMB_COUNT }, (_crumb, index) => index);

export interface TornTicketProps {
  children: React.ReactNode;
  intro: Animated.Value;
  isTearing: boolean;
  /** Point the ticket shrinks towards, from the top of the element. */
  turnOriginY: number;
}

const Crumb: React.FC<{ index: number; intro: Animated.Value }> = ({ index, intro }) => {
  const styles = useStyles();
  const start = 0.08 + index * 0.018;
  const drift = ((index * 37) % 30) - 15;
  const track = (middle: number, end: number) =>
    followKeyframes(intro, [
      { at: start, value: 0 },
      { at: start + 0.25, value: middle },
      { at: start + 0.55, value: end },
    ]);
  const opacity = followKeyframes(intro, [
    { at: start - 0.01, value: 0 },
    { at: start, value: 1 },
    { at: start + 0.25, value: 1 },
    { at: start + 0.55, value: 0 },
  ]);
  return (
    <Animated.View
      style={[
        styles.crumb,
        {
          left: `${7 + index * 6.6}%`,
          opacity,
          transform: [{ translateX: track(drift * 0.6, drift) }, { translateY: track(-30, 26) }],
        },
      ]}
    />
  );
};

/** The top of the ticket: torn off its stub, it turns on itself into a small ticket. */
export const TornTicket: React.FC<TornTicketProps> = ({
  children,
  intro,
  isTearing,
  turnOriginY,
}) => {
  const styles = useStyles();
  const turn = {
    opacity: followKeyframes(intro, [
      { at: CARD_APPEARS_AT, value: 1 },
      { at: CARD_APPEARS_AT + 0.02, value: 0 },
    ]),
    transform: [
      { perspective: 1000 },
      {
        rotateY: followAngle(intro, [
          { at: TURN_STARTS_AT, value: 0 },
          { at: CARD_APPEARS_AT, value: 90, easing: EASE_TURN },
        ]),
      },
      {
        scale: followKeyframes(intro, [
          { at: TURN_STARTS_AT, value: 1 },
          { at: CARD_APPEARS_AT, value: CARD_SCALE, easing: EASE_TURN },
        ]),
      },
    ],
    transformOrigin: ['50%', turnOriginY, 0],
  };
  const tear = {
    transform: [
      {
        translateY: followKeyframes(intro, [
          { at: 0, value: 0 },
          { at: 0.09, value: 5, easing: EASE_IN_OUT },
          { at: 0.3, value: 0, easing: EASE_IN_OUT },
          { at: 0.44, value: -26, easing: EASE_IN_OUT },
        ]),
      },
      {
        rotate: followAngle(intro, [
          { at: 0.09, value: 0 },
          { at: 0.3, value: 4.5, easing: EASE_IN_OUT },
          { at: 0.44, value: -1.5, easing: EASE_IN_OUT },
        ]),
      },
    ],
  };
  return (
    <>
      <Animated.View style={[styles.shrinking, turn]}>
        <Animated.View style={[styles.shrinking, styles.torn, tear]}>{children}</Animated.View>
      </Animated.View>
      {isTearing ? (
        <View style={styles.crumbs} pointerEvents="none">
          {CRUMBS.map((index) => (
            <Crumb key={index} index={index} intro={intro} />
          ))}
        </View>
      ) : null}
    </>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  crumb: {
    backgroundColor: colors.primary,
    borderRadius: 2,
    height: 6,
    position: 'absolute',
    top: -3,
    width: 6,
  },
  crumbs: {
    height: 0,
    zIndex: 2,
  },
  shrinking: {
    flexShrink: 1,
  },
  torn: {
    transformOrigin: '100% 100%',
  },
}));
