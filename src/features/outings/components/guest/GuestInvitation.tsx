import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/shared/components';
import { ILLUSTRATION_COLORS, spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useActivityVotes } from '../../hooks/useActivityVotes';
import { useGuestAnswer } from '../../hooks/useGuestAnswer';
import { OutingScheduling } from '../../types/scheduling';
import { comeActionLabel, invitationFor, invitedByLabel } from '../../utils/guestAnswerUtils';
import { TicketFrame } from '../ticket/TicketFrame';
import { TicketHeader } from '../ticket/TicketHeader';
import { UnfoldedTicket } from '../ticket/UnfoldedTicket';
import { answerActions } from './answerActions';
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
  const { scheduling, organizer, invitedBy, coming, hasDeclined } = useMemo(
    () => invitationFor(allScheduling, userId, now),
    [allScheduling, userId, now],
  );
  // In the order they were proposed: the tiles must not move while the others vote.
  const wishes = [...pool].sort((a, b) => a.activity.createdAt.localeCompare(b.activity.createdAt));
  const choice = useGuestAnswer({ outing, scheduling, wishes, userId, onHold });
  const isBusy = choice.isSaving || choice.stamp !== null;

  return (
    <Screen
      padded={false}
      testID="outing-hub"
      header={
        <TicketHeader
          title={hasDeclined ? 'Dommage !' : 'Tu viens ?'}
          context={hasDeclined ? 'C’est noté, tu ne viens pas' : invitedByLabel(invitedBy?.name)}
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
      <GuestPeople people={coming} onOpen={onOpenWho} style={styles.people} />
      <View style={styles.bottom}>
        <TicketFrame
          style={styles.frame}
          testID="guest-ticket"
          {...answerActions(
            choice,
            hasDeclined,
            comeActionLabel(choice.selectedDays, scheduling.days),
          )}
        >
          <View style={[styles.ticket, hasDeclined && !choice.hasChosen && styles.faded]}>
            <UnfoldedTicket testID="guest-ticket-body">
              <GuestTicketBody
                outing={outing}
                organizer={organizer}
                scheduling={scheduling}
                wishes={wishes}
                choice={choice}
                now={now}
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
  people: {
    marginBottom: spacing.sm,
    marginHorizontal: spacing.md,
  },
  ticket: {
    flexShrink: 1,
  },
});
