import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseRemindersResult } from '../../hooks/useReminders';
import { OutingMember } from '../../types/scheduling';
import { MembersGrid } from '../scheduling/MembersGrid';

export interface GroupPeopleProps {
  members: ReadonlyArray<OutingMember>;
  userId: string;
  reminders: UseRemindersResult;
  /** Changes the answer of the user; left out for the organizer, who always comes. */
  onChangeAnswer?: () => void;
}

/** « Avec » of the ticket: everybody invited, with their answer. */
export const GroupPeople: React.FC<GroupPeopleProps> = ({
  members,
  userId,
  reminders,
  onChangeAnswer,
}) => (
  <View style={styles.container}>
    <MembersGrid members={members} userId={userId} reminders={reminders} />
    {onChangeAnswer ? (
      <Button
        title="Changer ma réponse"
        variant="outline"
        fullWidth
        onPress={onChangeAnswer}
        testID="hub-row-who"
      />
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
});
