import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseRemindersResult } from '../../hooks/useReminders';
import { OutingMember } from '../../types/scheduling';
import { PersonTile } from './PersonTile';

const FACE_SIZE = 60;

export interface MembersGridProps {
  members: ReadonlyArray<OutingMember>;
  userId: string | null;
  /** Lets the organizer ask the guests for their answer. */
  reminders?: UseRemindersResult;
}

/** Everybody invited with their answer, four by row like the friends to invite. */
export const MembersGrid: React.FC<MembersGridProps> = ({ members, userId, reminders }) => {
  const canRemind = members.some((member) => reminders?.statusOf(member) === 'ready');
  return (
    <View style={styles.container}>
      <View style={styles.grid} accessibilityLabel="Participants" testID="members-grid">
        {members.map((member) => (
          <PersonTile
            key={member.userId}
            member={member}
            isMe={member.userId === userId}
            size={FACE_SIZE}
            reminder={
              reminders && {
                status: reminders.statusOf(member),
                isSending: reminders.isSending,
                onSend: () => void reminders.remind(member),
              }
            }
            style={styles.person}
          />
        ))}
      </View>
      {canRemind ? (
        <AppText variant="bodySmall" color="secondary">
          Touche un ami en attente pour le relancer.
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
  },
  person: {
    width: '25%',
  },
});
