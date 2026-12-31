import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useGuestAnswer } from '../../hooks/useGuestAnswer';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { ActivityResult } from '../../types/activities';
import { HubSection } from '../../types/hub';
import { OutingScheduling } from '../../types/scheduling';
import { comeActionLabel, invitationFor, invitedByLabel } from '../../utils/guestAnswerUtils';
import { answerActions } from '../guest/answerActions';
import { GuestDays } from '../guest/GuestDays';
import { GuestNote } from '../guest/GuestNote';
import { GuestPeople } from '../guest/GuestPeople';
import { LiveTicket } from './LiveTicket';

/** The wishes are already in the programme: only the days are left to tick. */
const NO_WISHES: ReadonlyArray<ActivityResult> = [];

export interface LiveInvitationProps {
  outing: OutingRow;
  hub: UseOutingHubResult;
  scheduling: OutingScheduling;
  userId: string;
  /** The days already over are not offered. */
  now: Date;
  onClose: () => void;
  onOpenSection: (section: HubSection) => void;
  /** True while the answer is being saved and stamped: this screen must stay. */
  onHold: (isHeld: boolean) => void;
}

/** The ticket of the steps for somebody who has not said yes: the same, to read and to answer. */
export const LiveInvitation: React.FC<LiveInvitationProps> = ({
  outing,
  hub,
  scheduling: allScheduling,
  userId,
  now,
  onClose,
  onOpenSection,
  onHold,
}) => {
  const { scheduling, organizer, invitedBy, coming, hasDeclined } = useMemo(
    () => invitationFor(allScheduling, userId, now),
    [allScheduling, userId, now],
  );
  const choice = useGuestAnswer({ outing, scheduling, wishes: NO_WISHES, userId, onHold });
  const isBusy = choice.isSaving || choice.stamp !== null;

  return (
    <LiveTicket
      outing={outing}
      hub={hub}
      userId={userId}
      onClose={onClose}
      onOpenSection={onOpenSection}
      invitation={{
        title: hasDeclined ? 'Dommage !' : 'Tu viens ?',
        invitedBy: invitedByLabel(invitedBy?.name),
        actions: answerActions(
          choice,
          hasDeclined,
          comeActionLabel(outing.start_date ? [] : choice.selectedDays, scheduling.days),
        ),
        stamp: choice.stamp,
        introduction: (
          <View style={styles.introduction}>
            <GuestNote note={outing.description} organizer={organizer} />
            <GuestPeople people={coming} onOpen={() => onOpenSection('who')} />
            {!outing.start_date && scheduling.days.length > 0 ? (
              <View style={styles.days}>
                <AppText variant="h3" accessibilityRole="header">
                  Quand tu peux ?
                </AppText>
                <GuestDays
                  outing={outing}
                  scheduling={scheduling}
                  choice={choice}
                  disabled={isBusy}
                />
              </View>
            ) : null}
          </View>
        ),
      }}
    />
  );
};

const styles = StyleSheet.create({
  days: {
    gap: spacing.sm,
  },
  introduction: {
    gap: spacing.sm,
  },
});
