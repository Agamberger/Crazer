import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { makeStyles } from '@/shared/theme';
import { followAngle, followKeyframes } from '@/shared/utils/keyframes';
import { getFirstName } from '@/shared/utils/nameUtils';
import { SendingAnimation } from '../../hooks/useSendingAnimation';
import { Sending, SendingPlan } from '../../types/sending';
import { sentMessage } from '../../utils/inviteeUtils';
import { CARD_APPEARS_AT, CARD_WIDTH, seatPeople, STUB_AREA_HEIGHT } from '../../utils/sendingPlan';
import { FlyingTicket } from './FlyingTicket';
import { SendingCaption } from './SendingCaption';
import { SendingCard, SendingCardContent } from './SendingCard';
import { SendingSeat } from './SendingSeat';

const FADE_DURATION_MS = 250;

export interface SendingSceneProps {
  sending: Sending;
  plan: SendingPlan;
  animation: SendingAnimation;
  content: SendingCardContent;
}

/** Ticket of an outing created without inviting anyone: it comes forward and stays. */
const SoloTicket: React.FC<{ intro: Animated.Value; content: SendingCardContent }> = ({
  intro,
  content,
}) => {
  const styles = useStyles();
  const arrived = CARD_APPEARS_AT + 0.4;
  return (
    <Animated.View
      style={[
        styles.solo,
        {
          opacity: followKeyframes(intro, [
            { at: CARD_APPEARS_AT - 0.01, value: 0 },
            { at: CARD_APPEARS_AT, value: 1 },
          ]),
          transform: [
            { perspective: 600 },
            {
              rotateY: followAngle(intro, [
                { at: CARD_APPEARS_AT, value: -90 },
                { at: arrived, value: 0, easing: Easing.bezier(0.3, 1.2, 0.5, 1) },
              ]),
            },
          ],
        },
      ]}
    >
      <SendingCard prefix="Ta" name="Sortie" content={content} />
    </Animated.View>
  );
};

/**
 * Drawn over the creation while the invitation leaves: the small tickets wait in a fan, then fly
 * one by one to the faces. A tap anywhere skips to the outing.
 */
export const SendingScene: React.FC<SendingSceneProps> = ({
  sending,
  plan,
  animation,
  content,
}) => {
  const styles = useStyles();
  const { clocks, isReduced, skip } = animation;
  const { box, seats, flights, fanY, landedAt } = plan;
  const people = seatPeople(sending.people);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const appearing = Animated.timing(fade, {
      toValue: 1,
      duration: isReduced ? FADE_DURATION_MS : 0,
      useNativeDriver: Platform.OS !== 'web',
    });
    appearing.start();
    return () => appearing.stop();
  }, [fade, isReduced]);

  return (
    <Pressable
      style={styles.overlay}
      onPress={skip}
      accessibilityRole="button"
      accessibilityLabel={animation.isLanded ? 'Voir la sortie' : 'Passer l’animation'}
      testID="sending-scene"
    >
      <Animated.View style={[styles.stage, { opacity: fade }]} pointerEvents="none">
        <View style={{ height: box.height, transform: [{ scale: box.scale }], width: box.width }}>
          {people.map((person, index) => (
            <SendingSeat
              key={person.id}
              person={person}
              index={index}
              position={seats[index]}
              landing={flights[index].landing}
              clocks={clocks}
            />
          ))}
          {people.length === 0 ? <SoloTicket intro={clocks.intro} content={content} /> : null}
          {sending.isConfirmed ? (
            <SendingCaption
              {...sentMessage(sending.people)}
              flight={clocks.flight}
              landedAt={landedAt}
            />
          ) : null}
          <View style={[styles.fan, { top: fanY }]}>
            {people.map((person, index) => (
              <FlyingTicket key={person.id} flight={flights[index]} clocks={clocks}>
                <SendingCard prefix="Pour" name={getFirstName(person.name)} content={content} />
              </FlyingTicket>
            ))}
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
};

const useStyles = makeStyles(() => ({
  fan: {
    left: '50%',
    position: 'absolute',
  },
  overlay: {
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    position: 'absolute',
    right: 0,
    top: 0,
  },
  solo: {
    left: '50%',
    marginLeft: -CARD_WIDTH / 2,
    position: 'absolute',
    top: 0,
  },
  stage: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    marginBottom: STUB_AREA_HEIGHT,
  },
}));
