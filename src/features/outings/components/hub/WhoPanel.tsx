import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { AppModal, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useInviteFriends } from '../../hooks/useInviteFriends';
import { useMyAnswer } from '../../hooks/useMyAnswer';
import { useReminders } from '../../hooks/useReminders';
import { OutingRights } from '../../types/outingRights';
import { OutingMember, OutingScheduling } from '../../types/scheduling';
import { inviteActionLabel, toTicketPerson } from '../../utils/inviteeUtils';
import { InvitePeople } from '../scheduling/InvitePeople';
import { MembersGrid } from '../scheduling/MembersGrid';
import { MyAnswerSection } from './MyAnswerSection';

export interface WhoPanelProps {
  visible: boolean;
  onClose: () => void;
  outing: OutingRow;
  members: OutingMember[];
  scheduling: OutingScheduling | null;
  userId: string | null;
  isOrganizer: boolean;
  rights: OutingRights;
}

/**
 * « Qui vient ? » page of an outing: everybody invited with their answer; a member answers (or
 * changes their answer), and those who may invite add friends, chosen as for a new outing.
 */
export const WhoPanel: React.FC<WhoPanelProps> = ({
  visible,
  onClose,
  outing,
  members,
  scheduling,
  userId,
  isOrganizer,
  rights,
}) => {
  const invitation = useInviteFriends(outing, members, visible && rights.canInvite);
  const myAnswer = useMyAnswer(outing, scheduling, userId, isOrganizer);
  const reminders = useReminders(outing, visible && rights.canRemind);
  const { invitees } = invitation;

  const people = (
    <>
      {myAnswer.canAnswer && myAnswer.myStatus ? (
        <MyAnswerSection
          myStatus={myAnswer.myStatus}
          onAnswer={(response) => void myAnswer.answer(response)}
          disabled={myAnswer.isSaving}
          feedback={myAnswer.feedback}
        />
      ) : null}
      <MembersGrid
        members={members}
        userId={userId}
        reminders={rights.canRemind ? reminders : undefined}
      />
    </>
  );

  const footer =
    rights.canInvite && invitees.length > 0 ? (
      <Button
        title={inviteActionLabel(invitees.map(toTicketPerson))}
        fullWidth
        loading={invitation.isInviting}
        onPress={() => void invitation.invite()}
        style={styles.footerButton}
        testID="btn-hub-invite"
      />
    ) : undefined;

  return (
    <AppModal
      visible={visible}
      onClose={onClose}
      variant="slideOver"
      title="Qui vient ?"
      footer={footer}
      testID="hub-who-panel"
    >
      {rights.canInvite ? (
        <InvitePeople invitation={invitation}>{people}</InvitePeople>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>{people}</ScrollView>
      )}
    </AppModal>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.lg,
  },
  footerButton: {
    flex: 1,
  },
});
