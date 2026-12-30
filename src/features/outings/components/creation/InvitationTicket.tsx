import React, { useState } from 'react';
import { Animated, Keyboard, StyleSheet } from 'react-native';
import { spacing } from '@/shared/theme';
import { followKeyframes } from '@/shared/utils/keyframes';
import { UseCreateOutingResult } from '../../hooks/useCreateOuting';
import { inviteActionLabel, sendingLabel, toTicketPerson } from '../../utils/inviteeUtils';
import { TornTicket } from '../sending/TornTicket';
import { TicketFrame } from '../ticket/TicketFrame';
import { UnfoldedTicket } from '../ticket/UnfoldedTicket';
import { InvitationBody } from './InvitationBody';

export interface InvitationTicketProps {
  creation: UseCreateOutingResult;
  onOpenWhen: () => void;
  /** Clock of the sending, which tears the ticket off. */
  intro: Animated.Value;
  /** The last ticket has landed: the stub leads to the outing. */
  isLanded: boolean;
  /** Point the torn ticket goes to, from the bottom of the screen. */
  fanFromBottom: number;
}

/** The ticket unfolded into the invitation. */
export const InvitationTicket: React.FC<InvitationTicketProps> = ({
  creation,
  onOpenWhen,
  intro,
  isLanded,
  fanFromBottom,
}) => {
  const [frameHeight, setFrameHeight] = useState(0);
  const people = creation.invitees.map(toTicketPerson);
  const { sending } = creation;

  const submit = (invite: boolean) => () => {
    Keyboard.dismiss();
    void creation.submit({ invite });
  };
  const createAlone = {
    title: people.length > 0 ? 'Créer sans inviter' : 'Créer la sortie',
    onPress: submit(false),
    testID: 'btn-create-outing',
  };
  const invite = {
    title: inviteActionLabel(people),
    icon: 'paper-plane',
    onPress: submit(true),
    testID: 'btn-send-invitation',
  } as const;
  const stub = people.length > 0 ? invite : createAlone;

  return (
    <TicketFrame
      style={styles.frame}
      stub={
        sending
          ? {
              title: isLanded ? 'Voir la sortie' : sendingLabel(sending.people),
              onPress: stub.onPress,
              testID: stub.testID,
            }
          : stub
      }
      stubStyle={{
        transform: [
          {
            translateY: followKeyframes(intro, [
              { at: 0.1, value: 0 },
              { at: 0.25, value: 7 },
              { at: 0.42, value: -3 },
              { at: 0.6, value: 0 },
            ]),
          },
        ],
      }}
      secondaryActions={people.length > 0 ? [createAlone] : []}
      secondaryStyle={{
        opacity: followKeyframes(intro, [
          { at: 0, value: 1 },
          { at: 0.22, value: 0 },
        ]),
      }}
      onLayout={({ nativeEvent }) => setFrameHeight(nativeEvent.layout.height)}
    >
      <TornTicket
        intro={intro}
        isTearing={sending !== null}
        turnOriginY={frameHeight + spacing.sm - fanFromBottom}
      >
        <UnfoldedTicket testID="invitation-body">
          <InvitationBody creation={creation} people={people} onOpenWhen={onOpenWhen} />
        </UnfoldedTicket>
      </TornTicket>
    </TicketFrame>
  );
};

const styles = StyleSheet.create({
  frame: {
    flexShrink: 1,
  },
});
