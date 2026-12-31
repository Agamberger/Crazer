import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText, InlineAlert } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseInviteFriendsResult } from '../../hooks/useInviteFriends';
import { FriendPicker } from '../creation/FriendPicker';
import { FriendsPlaceholder } from '../creation/FriendsPlaceholder';

export interface InvitePeopleProps {
  invitation: UseInviteFriendsResult;
  /** Who is already in the outing, above the friends to invite. */
  children: React.ReactNode;
}

/**
 * The friends who can be added to an outing, chosen as for a new one, under the people already in
 * it. It scrolls by itself.
 */
export const InvitePeople: React.FC<InvitePeopleProps> = ({ invitation, children }) => {
  const { invitees, invitableFriends, feedback } = invitation;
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
              {children}
              <AppText variant="h3">À inviter</AppText>
            </View>
          }
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {children}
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
