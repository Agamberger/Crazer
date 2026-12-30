import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Screen } from '@/shared/components';
import { useScrollReveal } from '@/shared/hooks';
import { followKeyframes } from '@/shared/utils/keyframes';
import { CreationPlace, useCreateOuting } from '../../hooks/useCreateOuting';
import { useSendingAnimation } from '../../hooks/useSendingAnimation';
import { RepeatedOuting } from '../../types/creation';
import { creationDrawing } from '../../utils/creationDrawing';
import { planSending, seatPeople } from '../../utils/sendingPlan';
import { CreationHeader } from '../creation/CreationHeader';
import { CreationTicket } from '../creation/CreationTicket';
import { InvitationStep } from '../creation/InvitationStep';
import { WhoWhenStep } from '../creation/WhoWhenStep';
import { WishesStep } from '../creation/WishesStep';
import { SendingScene } from '../sending/SendingScene';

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
 * New outing in two steps: who and when, then the wishes. The outing is then reviewed, and
 * the invitation sent explicitly; every step can be left empty and completed later from the outing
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
  const { width, height } = useWindowDimensions();
  const plan = planSending(seatPeople(sending?.people ?? []).length, { width, height });
  const animation = useSendingAnimation(sending, plan.landedAt, creation.openCreated);
  const { intro } = animation.clocks;
  const hasInvitees = creation.invitees.length > 0;
  const isInvitation = stage === 'invitation';
  const scroll = useScrollReveal();
  const { scrollToStart } = scroll;
  const whenRef = useRef<React.ComponentRef<typeof View>>(null);
  const [startsOnWhen, setStartsOnWhen] = useState(false);

  // Each stage starts from the top.
  useEffect(() => scrollToStart(), [stage, scrollToStart]);

  // Android back button: previous step instead of losing the draft; ignored while saving.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isSubmitting) return true;
      if (stage === 'whoWhen') return false;
      back();
      return true;
    });
    return () => subscription.remove();
  }, [stage, isSubmitting, back]);

  const openWhen = () => {
    if (stage === 'whoWhen') {
      scroll.scrollToTopOf(whenRef.current);
      return;
    }
    setStartsOnWhen(true);
    creation.goTo('whoWhen');
  };

  const goBack = () => {
    setStartsOnWhen(false);
    back();
  };

  const { title, context } = {
    whoWhen: { title: 'Avec qui ?', context: 'Nouvelle sortie' },
    wishes: { title: 'Envie de quoi ?', context: 'Nouvelle sortie' },
    invitation: hasInvitees
      ? { title: 'Ton invitation', context: 'Personne n’est prévenu avant l’envoi.' }
      : { title: 'Ta sortie', context: 'Tu inviteras des amis quand tu veux.' },
  }[stage];
  const shownDay = proposals.activeDay ?? proposals.days[proposals.days.length - 1];

  return (
    <View style={styles.fill}>
      <View
        style={styles.fill}
        aria-hidden={sending !== null}
        importantForAccessibility={sending ? 'no-hide-descendants' : 'auto'}
      >
        <Screen
          scrollable={!isInvitation}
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
                isFirst={stage === 'whoWhen'}
                onBack={goBack}
                onClose={onClose}
                disabled={isSubmitting}
              />
            </Animated.View>
          }
          footer={
            isInvitation ? null : <CreationTicket creation={creation} onOpenWhen={openWhen} />
          }
          footerVariant="floating"
          testID="create-outing-screen"
        >
          <View
            ref={scroll.contentRef}
            collapsable={false}
            style={isInvitation ? styles.fill : null}
          >
            {stage === 'whoWhen' ? (
              <WhoWhenStep
                creation={creation}
                scroll={scroll}
                whenRef={whenRef}
                startsOnWhen={startsOnWhen}
              />
            ) : null}
            {stage === 'wishes' ? (
              <WishesStep
                wishes={wishes}
                offeredWishes={creation.offeredWishes}
                query={creation.wishQuery}
                onChangeQuery={creation.setWishQuery}
                onAdd={creation.addWishTitle}
                onRemove={creation.removeWishTitle}
              />
            ) : null}
            {isInvitation ? (
              <InvitationStep
                creation={creation}
                onOpenWhen={openWhen}
                intro={intro}
                isLanded={animation.isLanded}
                fanFromBottom={plan.fanFromBottom}
              />
            ) : null}
          </View>
        </Screen>
      </View>
      {sending ? (
        <SendingScene
          sending={sending}
          plan={plan}
          animation={animation}
          content={{ days: proposals.days, momentsByDay: proposals.momentsByDay, wishes }}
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
