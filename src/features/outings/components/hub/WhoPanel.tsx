import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppModal, AppText, Button, InlineAlert } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useInviteFriends } from '../../hooks/useInviteFriends';
import { useMyAnswer } from '../../hooks/useMyAnswer';
import { OutingMember, OutingScheduling } from '../../types/scheduling';
import { inviteActionLabel, toTicketPerson } from '../../utils/inviteeUtils';
import { FriendPicker } from '../creation/FriendPicker';
import { FriendsPlaceholder } from '../creation/FriendsPlaceholder';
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
}

/**
 * « Qui vient ? » page of an outing: everybody invited with their answer; a member answers (or
 * changes their answer), the organizer invites more friends, chosen as for a new outing.
 */
export const WhoPanel: React.FC<WhoPanelProps> = ({
  visible,
  onClose,
  outing,
  members,
  scheduling,
  userId,
  isOrganizer,
}) => {
  const invitation = useInviteFriends(outing, members, visible && isOrganizer);
  const myAnswer = useMyAnswer(outing, scheduling, userId, isOrganizer);
  const { invitees, invitableFriends, feedback } = invitation;
  const canChoose = isOrganizer && invitableFriends.length > 0;

  const footer =
    isOrganizer && invitees.length > 0 ? (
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
      {canChoose ? (
        <FriendPicker
          friends={invitableFriends}
          selectedIds={invitees.map(({ id }) => id)}
          onToggle={invitation.toggle}
          canManageGroups={false}
          header={
            <View style={styles.header}>
              <MembersGrid members={members} userId={userId} />
              <AppText variant="h3">À inviter</AppText>
            </View>
          }
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {myAnswer.myStatus ? (
            <MyAnswerSection
              myStatus={myAnswer.myStatus}
              onAnswer={(response) => void myAnswer.answer(response)}
              disabled={myAnswer.isSaving}
              feedback={myAnswer.feedback}
            />
          ) : null}
          <MembersGrid members={members} userId={userId} />
          {isOrganizer ? (
            <FriendsPlaceholder
              status={invitation.friendsStatus}
              onRetry={invitation.retryFriends}
              title="Personne d’autre à inviter"
              description="Tous tes amis sont déjà invités."
            />
          ) : null}
        </ScrollView>
      )}
      {feedback ? (
        <InlineAlert tone={feedback.tone} message={feedback.message} testID="hub-invite-feedback" />
      ) : null}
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
  header: {
    gap: spacing.lg,
    paddingBottom: spacing.md,
  },
});
