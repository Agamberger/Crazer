import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { ParticipantStatus } from '@/shared/types';
import { InvitationResponse } from '../../store/useOutingSchedulingStore';

export interface AnswerBarProps {
  status: Extract<ParticipantStatus, 'invited' | 'declined'>;
  disabled: boolean;
  onAnswer: (response: InvitationResponse) => void;
}

/** Fixed at the bottom of an invitation: one tap answers it, the details come after. */
export const AnswerBar: React.FC<AnswerBarProps> = ({ status, disabled, onAnswer }) => (
  <View style={styles.container} testID="answer-bar">
    <Button
      title={status === 'declined' ? 'Finalement, je viens' : 'Je viens'}
      fullWidth
      disabled={disabled}
      onPress={() => onAnswer('accepted')}
      testID="answer-accepted"
    />
    {status === 'invited' ? (
      <View style={styles.row}>
        <Button
          title="Peut-être"
          variant="outline"
          disabled={disabled}
          onPress={() => onAnswer('maybe')}
          style={styles.flex}
          testID="answer-maybe"
        />
        <Button
          title="Je ne peux pas"
          variant="ghost"
          disabled={disabled}
          onPress={() => onAnswer('declined')}
          style={styles.flex}
          testID="answer-declined"
        />
      </View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
