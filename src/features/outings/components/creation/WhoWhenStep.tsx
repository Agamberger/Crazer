import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseCreateOutingResult } from '../../hooks/useCreateOuting';
import { DayMomentsPicker } from './DayMomentsPicker';
import { FriendPicker } from './FriendPicker';

export interface WhoWhenStepProps {
  creation: UseCreateOutingResult;
}

/** Step 1 of the creation: the friends first, then the days and moments to propose. */
export const WhoWhenStep: React.FC<WhoWhenStepProps> = ({ creation }) => (
  <View style={styles.container}>
    <AppText variant="h1">Avec qui ?</AppText>
    <FriendPicker
      friends={creation.friends}
      selectedIds={creation.inviteeIds}
      onToggle={creation.toggleInvitee}
      status={creation.friendsStatus}
      onRetry={creation.retryFriends}
    />
    <AppText variant="h2" style={styles.when}>
      Tu proposes quand ?
    </AppText>
    <DayMomentsPicker
      days={creation.days}
      onChangeDays={creation.setDays}
      momentsByDay={creation.momentsByDay}
      onToggleMoment={creation.toggleDayMoment}
      minDate={creation.today}
    />
  </View>
);

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  when: {
    marginTop: spacing.sm,
  },
});
