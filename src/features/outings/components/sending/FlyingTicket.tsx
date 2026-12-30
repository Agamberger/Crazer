import React from 'react';
import { Animated, Easing, View } from 'react-native';
import { makeStyles } from '@/shared/theme';
import { followAngle, followKeyframes } from '@/shared/utils/keyframes';
import { SendingClocks, TicketFlight } from '../../types/sending';
import {
  CARD_APPEARS_AT,
  CARD_HEIGHT,
  CARD_WIDTH,
  FAN_OPENS_AT,
  FLIGHT_DURATION,
} from '../../utils/sendingPlan';

const FAN_OPENED_AT = FAN_OPENS_AT + 0.36;
const DOT_SIZE = 10;
/** The path goes above the face, then drops onto it. */
const OVERSHOOT = 58;
const EASE_FAN = Easing.bezier(0.3, 1.5, 0.5, 1);
const EASE_ACROSS = Easing.bezier(0.45, 0, 0.6, 1);
const EASE_IN_OUT = Easing.inOut(Easing.ease);
const TRAIL = [
  { lag: 0.05, scale: 1, opacity: 0.8 },
  { lag: 0.1, scale: 0.75, opacity: 0.55 },
  { lag: 0.15, scale: 0.5, opacity: 0.35 },
];

export interface FlyingTicketProps {
  flight: TicketFlight;
  clocks: SendingClocks;
  children: React.ReactNode;
}

/** Moves from the fan to the face, `lag` seconds behind the ticket. */
const flightPath = ({ fan, target, departure }: TicketFlight, clock: Animated.Value, lag = 0) => {
  const start = departure + lag;
  const at = (share: number) => start + FLIGHT_DURATION * share;
  return [
    {
      translateX: followKeyframes(clock, [
        { at: start, value: fan.x },
        { at: at(1), value: target.x, easing: EASE_ACROSS },
      ]),
    },
    {
      translateY: followKeyframes(clock, [
        { at: start, value: fan.y },
        { at: at(0.14), value: fan.y + 12, easing: EASE_IN_OUT },
        { at: at(0.74), value: target.y - OVERSHOOT, easing: EASE_IN_OUT },
        { at: at(1), value: target.y, easing: EASE_IN_OUT },
      ]),
    },
  ];
};

const Trail: React.FC<Pick<FlyingTicketProps, 'flight' | 'clocks'>> = ({ flight, clocks }) => {
  const styles = useStyles();
  return TRAIL.map(({ lag, scale, opacity }) => {
    const at = (share: number) => flight.departure + lag + FLIGHT_DURATION * share;
    return (
      <Animated.View
        key={lag}
        style={[
          styles.dot,
          {
            opacity: followKeyframes(clocks.flight, [
              { at: at(0.2), value: 0 },
              { at: at(0.3), value: opacity },
              { at: at(0.8), value: opacity },
              { at: at(1), value: 0 },
            ]),
            transform: [...flightPath(flight, clocks.flight, lag), { scale }],
          },
        ]}
      />
    );
  });
};

/** A small ticket: turns over, opens with the fan, waits there, then flies to its face. */
export const FlyingTicket: React.FC<FlyingTicketProps> = ({ flight, clocks, children }) => {
  const styles = useStyles();
  const { fan, spin, departure, landing } = flight;
  const at = (share: number) => departure + FLIGHT_DURATION * share;
  // The path starts from the opened fan: the intro brings the ticket there.
  const opening = (value: number, easing: (progress: number) => number) =>
    followKeyframes(clocks.intro, [
      { at: FAN_OPENS_AT, value: -value },
      { at: FAN_OPENED_AT, value: 0, easing },
    ]);

  return (
    <View style={styles.anchor}>
      <Trail flight={flight} clocks={clocks} />
      <Animated.View
        style={[
          styles.card,
          {
            opacity: followKeyframes(clocks.intro, [
              { at: CARD_APPEARS_AT - 0.01, value: 0 },
              { at: CARD_APPEARS_AT, value: 1 },
            ]),
            transform: [
              { translateX: opening(fan.x, EASE_FAN) },
              { translateY: opening(fan.y, EASE_IN_OUT) },
              ...flightPath(flight, clocks.flight),
            ],
          },
        ]}
      >
        <Animated.View
          style={{
            opacity: followKeyframes(clocks.flight, [
              { at: landing - 0.03, value: 1 },
              { at: landing, value: 0 },
            ]),
            transform: [
              { perspective: 600 },
              {
                rotate: followAngle(clocks.intro, [
                  { at: FAN_OPENS_AT, value: -fan.angle },
                  { at: FAN_OPENED_AT, value: 0, easing: EASE_FAN },
                ]),
              },
              {
                rotate: followAngle(clocks.flight, [
                  { at: departure, value: fan.angle },
                  { at: at(0.16), value: 0, easing: EASE_IN_OUT },
                  { at: at(0.74), value: spin, easing: EASE_IN_OUT },
                ]),
              },
              {
                scale: followKeyframes(clocks.flight, [
                  { at: departure, value: 1 },
                  { at: at(0.16), value: 1.12, easing: EASE_IN_OUT },
                  { at: at(0.74), value: 0.5, easing: EASE_IN_OUT },
                  { at: at(1), value: 0.3 },
                ]),
              },
              {
                rotateY: followAngle(clocks.intro, [
                  { at: CARD_APPEARS_AT, value: -90 },
                  { at: CARD_APPEARS_AT + 0.2, value: 0, easing: Easing.out(Easing.ease) },
                ]),
              },
            ],
          }}
        >
          {children}
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  anchor: {
    height: 0,
    position: 'absolute',
    width: 0,
  },
  card: {
    left: -CARD_WIDTH / 2,
    position: 'absolute',
    top: -CARD_HEIGHT / 2,
  },
  dot: {
    backgroundColor: colors.primaryText,
    borderRadius: DOT_SIZE / 2,
    height: DOT_SIZE,
    left: -DOT_SIZE / 2,
    position: 'absolute',
    top: -DOT_SIZE / 2,
    width: DOT_SIZE,
  },
}));
