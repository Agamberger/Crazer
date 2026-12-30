import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { ILLUSTRATION_COLORS } from '@/shared/theme';
import { followAngle, followKeyframes, Keyframe } from '@/shared/utils/keyframes';
import { FLIGHT_DURATION_MS } from '../../hooks/useTicketFlights';
import { FlightContent, TicketFlight } from '../../types/flight';
import { dayKeyToDate } from '../../utils/availabilityUtils';
import { faceColor, MOMENT_ILLUSTRATIONS, wishIllustration } from '../../utils/illustrationUtils';
import { SkyFill } from '../ticket/SkyFill';

const SIZE = 56;
/** Two crumbs follow the choice, a little late. */
const CRUMB_LAGS = [0.09, 0.16];
const CLOCK_END = 1 + CRUMB_LAGS[CRUMB_LAGS.length - 1];

const colorOf = (content: FlightContent): string => {
  if (content.kind === 'person') return faceColor(content.id);
  if (content.kind === 'wish') {
    return wishIllustration(content.wish.title, content.wish.placeId !== null).color;
  }
  return MOMENT_ILLUSTRATIONS[content.moments[0] ?? 'evening'].color;
};

const ChoiceDrawing: React.FC<{ content: FlightContent }> = ({ content }) => {
  if (content.kind === 'person') {
    const { name, avatarUrl } = content.person;
    return <Avatar name={name} imageUrl={avatarUrl} size={SIZE} tint={colorOf(content)} />;
  }
  if (content.kind === 'day') {
    return (
      <View style={[styles.drawing, styles.day]}>
        <SkyFill moments={content.moments} />
        <AppText weight="bold" style={styles.number}>
          {dayKeyToDate(content.id).getDate()}
        </AppText>
      </View>
    );
  }
  const { icon, color } = wishIllustration(content.wish.title, content.wish.placeId !== null);
  return (
    <View style={[styles.drawing, { backgroundColor: color }]}>
      <Ionicons name={icon} size={28} color={ILLUSTRATION_COLORS.ink} />
    </View>
  );
};

const ACROSS = Easing.bezier(0.4, 0, 0.6, 1);
const RISE = Easing.out(Easing.ease);
const DIVE = Easing.bezier(0.5, 0, 0.9, 0.7);
const CLIMB = Easing.bezier(0.1, 0.6, 0.4, 1);

/** Up a little then down to the ticket, or up from it and a little above where it goes back. */
const verticalPath = (distance: number, isAdded: boolean, lag: number): Keyframe[] =>
  isAdded
    ? [
        { at: lag, value: 0 },
        { at: lag + 0.3, value: -52, easing: RISE },
        { at: lag + 1, value: distance, easing: DIVE },
      ]
    : [
        { at: lag, value: 0 },
        { at: lag + 0.74, value: distance - 30, easing: CLIMB },
        { at: lag + 1, value: distance, easing: Easing.in(Easing.ease) },
      ];

/** A choice on its way between what was tapped and the ticket. */
export const FlyingChoice: React.FC<{
  flight: TicketFlight;
  path: NonNullable<TicketFlight['path']>;
}> = ({ flight, path }) => {
  const { content, isAdded, delayMs } = flight;
  const { from, to } = path;
  const clock = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(clock, {
      toValue: CLOCK_END,
      duration: FLIGHT_DURATION_MS * CLOCK_END,
      delay: delayMs,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [clock, delayMs]);

  const follow = (lag: number) => [
    {
      translateX: followKeyframes(clock, [
        { at: lag, value: 0 },
        { at: lag + 1, value: to.x - from.x, easing: ACROSS },
      ]),
    },
    { translateY: followKeyframes(clock, verticalPath(to.y - from.y, isAdded, lag)) },
  ];
  const position = { left: from.x - SIZE / 2, top: from.y - SIZE / 2 };

  return (
    <>
      {CRUMB_LAGS.map((lag) => (
        <Animated.View
          key={lag}
          style={[
            styles.flyer,
            position,
            {
              opacity: followKeyframes(clock, [
                { at: lag + 0.18, value: 0 },
                { at: lag + 0.3, value: 0.9 },
                { at: lag + 1, value: 0 },
              ]),
              transform: follow(lag),
            },
          ]}
        >
          <View style={[styles.crumb, { backgroundColor: colorOf(content) }]} />
        </Animated.View>
      ))}
      <Animated.View
        style={[
          styles.flyer,
          position,
          {
            opacity: followKeyframes(clock, [
              { at: 0, value: 0 },
              { at: 0.02, value: 1 },
              { at: 0.92, value: 1 },
              { at: 1, value: 0 },
            ]),
            transform: [
              ...follow(0),
              {
                scale: followKeyframes(clock, [
                  { at: 0, value: isAdded ? 1 : 0.4 },
                  { at: 0.92, value: isAdded ? 0.45 : 1 },
                ]),
              },
              {
                rotate: followAngle(clock, [
                  { at: 0, value: isAdded ? 0 : -340 },
                  { at: 0.94, value: isAdded ? 340 : 0 },
                ]),
              },
            ],
          },
        ]}
      >
        <ChoiceDrawing content={content} />
      </Animated.View>
    </>
  );
};

const styles = StyleSheet.create({
  crumb: {
    borderRadius: 6,
    height: 12,
    width: 12,
  },
  day: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  drawing: {
    alignItems: 'center',
    borderRadius: SIZE / 2,
    height: SIZE,
    justifyContent: 'center',
    width: SIZE,
  },
  flyer: {
    alignItems: 'center',
    height: SIZE,
    justifyContent: 'center',
    position: 'absolute',
    width: SIZE,
  },
  number: {
    color: ILLUSTRATION_COLORS.ink,
    fontSize: 20,
  },
});
