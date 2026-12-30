import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/shared/components';
import { ILLUSTRATION_COLORS } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useActivityVotes } from '../../hooks/useActivityVotes';
import { useGuestAnswer } from '../../hooks/useGuestAnswer';
import { OutingScheduling } from '../../types/scheduling';
import {
  comeActionLabel,
  invitedByLabel,
  memberToTicketPerson,
} from '../../utils/guestAnswerUtils';
import { upcomingDays } from '../../utils/momentUtils';
import { TicketFrame } from '../ticket/TicketFrame';
import { TicketHeader } from '../ticket/TicketHeader';
import { UnfoldedTicket } from '../ticket/UnfoldedTicket';
import { AnswerStamp } from './AnswerStamp';
import { GuestPeople } from './GuestPeople';
import { GuestTicketBody } from './GuestTicketBody';

export interface GuestInvitationProps {
  outing: OutingRow;
  scheduling: OutingScheduling;
  userId: string;
  /** The days already over are not offered. */
  now: Date;
  onClose: () => void;
  onOpenWho: () => void;
  /** True while the answer is being saved and stamped: this screen must stay. */
  onHold: (isHeld: boolean) => void;
}

/**
 * The ticket a guest receives: they tick the days and the wishes they like, then answer once.
 * Nothing has to be ticked. After « Je ne peux pas », the ticket fades and can still be taken.
 */
export const GuestInvitation: React.FC<GuestInvitationProps> = ({
  outing,
  scheduling: allScheduling,
  userId,
  now,
  onClose,
  onOpenWho,
  onHold,
}) => {
  const { pool } = useActivityVotes(outing.id);
  const scheduling = useMemo(
    () => ({ ...allScheduling, days: upcomingDays(allScheduling.days, now) }),
    [allScheduling, now],
  );
  // In the order they were proposed: the tiles must not move while the others vote.
  const wishes = [...pool].sort((a, b) => a.activity.createdAt.localeCompare(b.activity.createdAt));
  const choice = useGuestAnswer({ outing, scheduling, wishes, userId, onHold });
  const { members } = scheduling;
  const organizer = members.find(({ isOrganizer }) => isOrganizer);
  const coming = members.filter((m) => m.status === 'accepted' && m.userId !== userId);
  const hasDeclined = members.some((m) => m.userId === userId && m.status === 'declined');
  const isBusy = choice.isSaving || choice.stamp !== null;

  return (
    <Screen
      padded={false}
      testID="outing-hub"
      header={
        <TicketHeader
          title={hasDeclined ? 'Dommage !' : 'Tu viens ?'}
          context={hasDeclined ? 'C’est noté, tu ne viens pas' : invitedByLabel(organizer)}
          drawing={{
            icon: 'people',
            color: hasDeclined ? null : ILLUSTRATION_COLORS.faces[0],
          }}
          back={{
            icon: 'arrow-back',
            label: 'Retour',
            onPress: onClose,
            testID: 'btn-hub-close',
          }}
        />
      }
    >
      <GuestPeople people={coming.map(memberToTicketPerson)} onOpen={onOpenWho} />
      <View style={styles.bottom}>
        <TicketFrame
          style={styles.frame}
          testID="guest-ticket"
          stub={{
            title: hasDeclined
              ? 'Finalement, je viens'
              : comeActionLabel(choice.selectedDays, scheduling.days),
            onPress: () => void choice.answer('accepted'),
            loading: choice.isSaving,
            testID: 'answer-accepted',
          }}
          secondaryStyle={choice.stamp ? styles.hidden : undefined}
          secondaryActions={
            hasDeclined
              ? []
              : [
                  {
                    title: 'Peut-être',
                    onPress: () => void choice.answer('maybe'),
                    testID: 'answer-maybe',
                  },
                  {
                    title: 'Je ne peux pas',
                    onPress: () => void choice.answer('declined'),
                    testID: 'answer-declined',
                  },
                ]
          }
        >
          <View style={[styles.ticket, hasDeclined && !choice.hasChosen && styles.faded]}>
            <UnfoldedTicket testID="guest-ticket-body">
              <GuestTicketBody
                outing={outing}
                organizer={organizer && memberToTicketPerson(organizer)}
                scheduling={scheduling}
                wishes={wishes}
                choice={choice}
                disabled={isBusy}
              />
            </UnfoldedTicket>
            {choice.stamp ? <AnswerStamp response={choice.stamp} /> : null}
          </View>
        </TicketFrame>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  bottom: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  faded: {
    opacity: 0.6,
  },
  frame: {
    flexShrink: 1,
  },
  /** Keeps its room, so that the ticket does not move under the stamp. */
  hidden: {
    opacity: 0,
  },
  ticket: {
    flexShrink: 1,
  },
});
