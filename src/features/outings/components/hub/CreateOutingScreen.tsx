import React, { useEffect } from 'react';
import { Animated, BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Screen } from '@/shared/components';
import { useScrollReveal } from '@/shared/hooks';
import { followKeyframes } from '@/shared/utils/keyframes';
import { CreationPlace, useCreateOuting } from '../../hooks/useCreateOuting';
import { usePageSlide } from '../../hooks/usePageSlide';
import { useSendingAnimation } from '../../hooks/useSendingAnimation';
import { useTicketFlights } from '../../hooks/useTicketFlights';
import { RepeatedOuting } from '../../types/creation';
import { creationDrawing } from '../../utils/creationDrawing';
import { toTicketPerson, withPeopleLabel } from '../../utils/inviteeUtils';
import { planSending, seatPeople } from '../../utils/sendingPlan';
import { CreationHeader } from '../creation/CreationHeader';
import { CreationPage } from '../creation/CreationPage';
import { CreationTicket } from '../creation/CreationTicket';
import { FlightLayer } from '../creation/FlightLayer';
import { InvitationStep } from '../creation/InvitationStep';
import { SendingScene } from '../sending/SendingScene';

const NEW_OUTING = 'Nouvelle sortie';

const HEADER_LEAVES = [
  { at: 0, value: 1 },
  { at: 0.22, value: 0 },
];

export interface CreateOutingScreenProps {
  onCreated: (outingId: string) => void;
  onClose: () => void;
  /** Place the outing is created around: added as its first wish. */
  place?: CreationPlace | null;
  /** Name the outing starts with (e.g. a not retained activity turned into an outing). */
  initialTitle?: string;
  /** Former outing to do again: its friends and what they did are already chosen. */
  repeated?: RepeatedOuting | null;
}

/**
 * New outing, one page for each part of its ticket: who, when, then the wishes. The outing is then
 * reviewed, and the invitation sent explicitly; every page can be left empty and completed later from the outing
 * hub. The ticket at the bottom fills up along the way, leads back to any step, then unfolds into
 * the invitation, and is torn off when it is sent.
 */
export const CreateOutingScreen: React.FC<CreateOutingScreenProps> = ({
  onCreated,
  onClose,
  place = null,
  initialTitle,
  repeated = null,
}) => {
  const creation = useCreateOuting(onCreated, place, initialTitle, repeated);
  const { stage, isSubmitting, back, proposals, wishes, sending } = creation;
  const { days, activeDay } = proposals;
  const people = creation.invitees.map(toTicketPerson);
  const { width, height } = useWindowDimensions();
  const plan = planSending(seatPeople(sending?.people ?? []).length, { width, height });
  const animation = useSendingAnimation(sending, plan.landedAt, creation.openCreated);
  const { intro } = animation.clocks;
  const hasInvitees = people.length > 0;
  const isInvitation = stage === 'invitation';
  const scroll = useScrollReveal();
  const { scrollToStart } = scroll;
  const slide = usePageSlide(stage, creation.isGoingBack);
  const flights = useTicketFlights({
    who: people.map((person) => ({ kind: 'person', id: person.id, person })),
    when: days.map((day) => ({ kind: 'day', id: day, moments: proposals.momentsByDay[day] })),
    wishes: wishes.map((wish) => ({ kind: 'wish', id: wish.title, wish })),
  });

  // Each stage starts from the top.
  useEffect(() => scrollToStart(), [stage, scrollToStart]);

  // Android back button: previous step instead of losing the draft; ignored while saving.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isSubmitting) return true;
      if (stage === 'who') return false;
      back();
      return true;
    });
    return () => subscription.remove();
  }, [stage, isSubmitting, back]);

  const { title, context } = {
    who: { title: 'Avec qui ?', context: NEW_OUTING },
    when: {
      title: 'Quand ?',
      context: hasInvitees ? withPeopleLabel(people) : NEW_OUTING,
    },
    wishes: { title: 'Envie de quoi ?', context: creation.title.trim() || NEW_OUTING },
    invitation: hasInvitees
      ? { title: 'Ton invitation', context: 'Personne n’est prévenu avant l’envoi.' }
      : { title: 'Ta sortie', context: 'Tu inviteras des amis quand tu veux.' },
  }[stage];
  const shownDay = days.find((day) => day === activeDay) ?? days[days.length - 1];

  return (
    <View style={styles.fill}>
      <View
        style={styles.fill}
        aria-hidden={sending !== null}
        importantForAccessibility={sending ? 'no-hide-descendants' : 'auto'}
      >
        <Screen
          scrollable={stage === 'when' || stage === 'wishes'}
          padded={!isInvitation}
          avoidKeyboard
          scrollRef={scroll.scrollRef}
          scrollEvents={scroll.scrollEvents}
          header={
            <Animated.View style={{ opacity: followKeyframes(intro, HEADER_LEAVES) }}>
              <CreationHeader
                title={title}
                context={context}
                drawing={
                  creationDrawing({
                    stage,
                    moments: shownDay ? proposals.momentsByDay[shownDay] : [],
                    lastInviteeId: creation.lastInviteeId,
                    lastWish: wishes[wishes.length - 1] ?? null,
                  }) ?? undefined
                }
                isFirst={stage === 'who'}
                onBack={back}
                onClose={onClose}
                disabled={isSubmitting}
              />
            </Animated.View>
          }
          footer={
            stage === 'invitation' ? null : (
              <CreationTicket creation={creation} stage={stage} flights={flights} />
            )
          }
          footerVariant="floating"
          testID="create-outing-screen"
        >
          <Animated.View
            ref={scroll.contentRef}
            collapsable={false}
            style={[(isInvitation || stage === 'who') && styles.fill, !isInvitation && slide]}
          >
            {stage === 'invitation' ? null : (
              <CreationPage creation={creation} part={stage} scroll={scroll} flights={flights} />
            )}
            {isInvitation ? (
              <InvitationStep
                creation={creation}
                intro={intro}
                isLanded={animation.isLanded}
                fanFromBottom={plan.fanFromBottom}
              />
            ) : null}
          </Animated.View>
        </Screen>
      </View>
      <FlightLayer flights={flights.flights} layerRef={flights.layerRef} />
      {sending ? (
        <SendingScene
          sending={sending}
          plan={plan}
          animation={animation}
          content={{ days, momentsByDay: proposals.momentsByDay, wishes }}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
