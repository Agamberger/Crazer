import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, Easing, View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { makeStyles, typography } from '@/shared/theme';
import { followAngle, followKeyframes } from '@/shared/utils/keyframes';
import { getFirstName } from '@/shared/utils/nameUtils';
import { TicketPerson } from '../../types/creation';
import { Point, SendingClocks } from '../../types/sending';
import { faceColor } from '../../utils/illustrationUtils';
import { SEAT_SIZE } from '../../utils/sendingPlan';
import { SeatImpact } from './SeatImpact';

const NAME_OVERFLOW = 12;
const EASE_OUT = Easing.out(Easing.ease);

export interface SendingSeatProps {
  person: TicketPerson;
  index: number;
  position: Point;
  /** When its ticket arrives. */
  landing: number;
  clocks: SendingClocks;
}

/** The face of a friend: dimmed at first, it lights up with a check when its ticket lands. */
export const SendingSeat: React.FC<SendingSeatProps> = ({
  person,
  index,
  position,
  landing,
  clocks,
}) => {
  const styles = useStyles();
  const arrival = 0.5 + index * 0.05;
  const lit = landing - 0.05;
  const appearing = (from: number, to: number) =>
    followKeyframes(clocks.intro, [
      { at: arrival, value: from },
      { at: arrival + 0.3, value: to, easing: EASE_OUT },
    ]);
  const bounce = (rest: number, squashed: number, stretched: number) =>
    followKeyframes(clocks.flight, [
      { at: lit, value: rest },
      { at: lit + 0.1, value: squashed, easing: EASE_OUT },
      { at: lit + 0.25, value: stretched, easing: EASE_OUT },
      { at: lit + 0.46, value: rest, easing: EASE_OUT },
    ]);

  return (
    <Animated.View
      style={[
        styles.seat,
        { left: position.x - SEAT_SIZE / 2, top: position.y - SEAT_SIZE / 2 },
        {
          opacity: appearing(0, 1),
          transform: [{ translateY: appearing(12, 0) }, { scale: appearing(0.8, 1) }],
        },
      ]}
      testID={`sending-seat-${person.id}`}
    >
      <SeatImpact landing={landing} clocks={clocks} />
      <Animated.View
        style={{
          opacity: followKeyframes(clocks.flight, [
            { at: lit, value: 0.32 },
            { at: lit + 0.2, value: 1, easing: EASE_OUT },
          ]),
        }}
      >
        <Animated.View
          style={{
            transform: [
              { translateY: bounce(0, 5, -6) },
              { scaleX: bounce(1, 1.12, 0.95) },
              { scaleY: bounce(1, 0.84, 1.1) },
            ],
          }}
        >
          <Avatar
            name={person.name}
            imageUrl={person.avatarUrl}
            size={SEAT_SIZE}
            tint={faceColor(person.id)}
          />
        </Animated.View>
        <View style={styles.label}>
          <AppText weight="semibold" align="center" numberOfLines={1} style={styles.name}>
            {getFirstName(person.name)}
          </AppText>
        </View>
      </Animated.View>
      <Animated.View
        style={[
          styles.badge,
          {
            transform: [
              {
                scale: followKeyframes(clocks.flight, [
                  { at: lit + 0.14, value: 0 },
                  { at: lit + 0.38, value: 1.2, easing: EASE_OUT },
                  { at: lit + 0.48, value: 1, easing: EASE_OUT },
                ]),
              },
              {
                rotate: followAngle(clocks.flight, [
                  { at: lit + 0.14, value: -60 },
                  { at: lit + 0.38, value: 8, easing: EASE_OUT },
                  { at: lit + 0.48, value: 0, easing: EASE_OUT },
                ]),
              },
            ],
          },
        ]}
      >
        <Ionicons name="checkmark-sharp" size={18} color={styles.check.color} />
      </Animated.View>
    </Animated.View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  badge: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.background,
    borderRadius: 11,
    borderWidth: 3,
    height: 32,
    justifyContent: 'center',
    position: 'absolute',
    right: -6,
    top: 42,
    width: 32,
  },
  check: {
    color: colors.onPrimary,
  },
  label: {
    marginHorizontal: -NAME_OVERFLOW,
    marginTop: 7,
  },
  name: {
    fontSize: typography.fontSizes.sm,
    lineHeight: 18,
  },
  seat: {
    position: 'absolute',
    width: SEAT_SIZE,
  },
}));
