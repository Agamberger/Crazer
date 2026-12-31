import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { useOutingThread } from '../../hooks/useOutingThread';
import { HubSection } from '../../types/hub';
import { ParticipantAvatars } from '../scheduling/ParticipantAvatars';
import { CancelledCard, EndCard } from './LiveCards';
import { OutingMap } from './OutingMap';
import { ThreadSteps } from './ThreadSteps';

export interface OutingThreadProps {
  outing: OutingRow;
  hub: UseOutingHubResult;
  onOpenSection: (section: HubSection) => void;
}

/**
 * An outing to read, in the order it happened: who comes, where, then each step. For an outing
 * called off, or over for somebody who did not come; the others are on the ticket.
 */
export const OutingThread: React.FC<OutingThreadProps> = ({ outing, hub, onOpenSection }) => {
  const thread = useOutingThread(outing, hub.scheduling, hub.userId);
  const { steps, members } = thread;
  const isOver = outing.status === 'done';

  return (
    <View style={styles.thread}>
      <View style={styles.people}>
        <ParticipantAvatars members={members} testID="hub-who-avatars" />
        <Button
          title="Qui vient ?"
          leftIcon="people-outline"
          variant="outline"
          size="sm"
          onPress={() => onOpenSection('who')}
          testID="hub-row-who"
        />
      </View>

      <OutingMap places={thread.places} />

      {isOver ? <EndCard steps={steps} /> : null}
      {outing.status === 'cancelled' ? <CancelledCard startDate={outing.start_date} /> : null}

      <ThreadSteps thread={thread} isOver={isOver} startDate={outing.start_date} />

      <Button
        title="Détails de la sortie"
        variant="ghost"
        onPress={() => onOpenSection('what')}
        testID="hub-row-what"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  people: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  thread: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
});
