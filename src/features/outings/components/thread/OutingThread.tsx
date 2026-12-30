import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { useOutingLive } from '../../hooks/useOutingLive';
import { useOutingThread } from '../../hooks/useOutingThread';
import { HubSection } from '../../types/hub';
import { ParticipantAvatars } from '../scheduling/ParticipantAvatars';
import { CancelledCard, EndCard } from './LiveCards';
import { OutingMap } from './OutingMap';
import { ThreadSteps } from './ThreadSteps';
import { WhenCard } from './WhenCard';

export interface OutingThreadProps {
  outing: OutingRow;
  hub: UseOutingHubResult;
  onOpenSection: (section: HubSection) => void;
}

/**
 * An outing to read, in the order it happens: who comes, where, when, then each step. For those
 * who have not answered, and for an outing called off; the others act on the ticket.
 */
export const OutingThread: React.FC<OutingThreadProps> = ({ outing, hub, onOpenSection }) => {
  const thread = useOutingThread(outing, hub.scheduling, hub.userId);
  const { steps, members } = thread;
  const live = useOutingLive(outing, members, hub.userId);
  const isCancelled = outing.status === 'cancelled';
  const isClosed = live.isOver || isCancelled;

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

      {live.isOver ? <EndCard steps={steps} /> : null}
      {isCancelled ? <CancelledCard startDate={outing.start_date} /> : null}
      {live.isLive || isClosed ? null : <WhenCard outing={outing} recaps={hub.recaps} />}

      <ThreadSteps thread={thread} live={live} userId={hub.userId} startDate={outing.start_date} />

      {isClosed ? (
        <Button
          title="Détails de la sortie"
          variant="ghost"
          onPress={() => onOpenSection('what')}
          testID="hub-row-what"
        />
      ) : null}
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
