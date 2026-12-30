import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText, InlineAlert } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseInviteFriendsResult } from '../../hooks/useInviteFriends';
import { UseRemindersResult } from '../../hooks/useReminders';
import { OutingMember } from '../../types/scheduling';
import { FriendPicker } from '../creation/FriendPicker';
import { FriendsPlaceholder } from '../creation/FriendsPlaceholder';
import { MembersGrid } from './MembersGrid';

export interface OrganizerPeopleProps {
  members: ReadonlyArray<OutingMember>;
  userId: string | null;
  invitation: UseInviteFriendsResult;
  reminders: UseRemindersResult;
}

/**
 * The guests of an outing seen by its organizer: who comes, who can be reminded, and the friends to
 * invite, chosen as for a new outing. It scrolls by itself.
 */
export const OrganizerPeople: React.FC<OrganizerPeopleProps> = ({
  members,
  userId,
  invitation,
  reminders,
}) => {
  const { invitees, invitableFriends, feedback } = invitation;
  const guests = <MembersGrid members={members} userId={userId} reminders={reminders} />;
  return (
    <View style={styles.container}>
      {invitableFriends.length > 0 ? (
        <FriendPicker
          friends={invitableFriends}
          selectedIds={invitees.map(({ id }) => id)}
          onToggle={invitation.toggle}
          canManageGroups={false}
          searchLabel="Inviter un ami"
          header={
            <View style={styles.header}>
              {guests}
              <AppText variant="h3">À inviter</AppText>
            </View>
          }
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {guests}
          <FriendsPlaceholder
            status={invitation.friendsStatus}
            onRetry={invitation.retryFriends}
            title="Personne d’autre à inviter"
            description="Tous tes amis sont déjà invités."
          />
        </ScrollView>
      )}
      {feedback ? (
        <InlineAlert tone={feedback.tone} message={feedback.message} testID="hub-invite-feedback" />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.sm,
  },
  header: {
    gap: spacing.lg,
    paddingBottom: spacing.md,
  },
});
