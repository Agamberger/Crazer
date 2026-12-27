import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseOutingLiveResult } from '../../hooks/useOutingLive';
import { ThreadStep } from '../../types/thread';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { outingSummary } from '../../utils/liveUtils';
import { ThreadCard } from './ThreadCard';

export interface LiveCardsProps {
  live: UseOutingLiveResult;
  steps: ThreadStep[];
}

/** « C'est parti ! »: on the day, any attendee starts the outing. */
export const StartCard: React.FC<LiveCardsProps> = ({ live, steps }) => (
  <ThreadCard
    mark="!"
    tone="done"
    status="C’est aujourd’hui"
    title="On y va ?"
    isHighlighted
    testID="thread-start"
  >
    <AppText color="secondary">
      {steps.length > 0
        ? `On commence par : ${steps[0].step.title}. Chacun verra où en est le groupe.`
        : 'Rien de prévu : vous verrez sur place. Chacun verra où en est le groupe.'}
    </AppText>
    <Button
      title="C’est parti !"
      fullWidth
      disabled={live.isSaving}
      onPress={() => void live.start()}
      testID="btn-start-outing"
    />
  </ThreadCard>
);

/** The outing is over: what it was, and a way back when it goes on after all. */
export const EndCard: React.FC<LiveCardsProps> = ({ live, steps }) => (
  <ThreadCard
    mark="✓"
    tone="done"
    status="Sortie terminée"
    title="Belle sortie !"
    testID="thread-end"
  >
    <AppText color="secondary">{outingSummary(steps.map(({ step }) => step))}</AppText>
    {live.canResume ? (
      <Button
        title="En fait, on continue"
        variant="outline"
        size="sm"
        disabled={live.isSaving}
        onPress={() => void live.resume()}
        testID="btn-resume-outing"
      />
    ) : null}
  </ThreadCard>
);

/** The organizer called the outing off. */
export const CancelledCard: React.FC<{ startDate: string | null }> = ({ startDate }) => (
  <ThreadCard
    mark="✕"
    tone="past"
    status="Elle n’aura pas lieu"
    title="Sortie annulée"
    testID="thread-cancelled"
  >
    {startDate ? (
      <AppText color="secondary">{`Elle était prévue ${formatOutingDate(startDate)}.`}</AppText>
    ) : null}
  </ThreadCard>
);

/** At the end of the thread: going home alone, or ending the outing for everybody. */
export const LiveExit: React.FC<Pick<LiveCardsProps, 'live'>> = ({ live }) => {
  const hasLeft = live.myStatus === 'left';
  return (
    <View style={styles.exit}>
      {hasLeft ? (
        <AppText color="secondary" align="center">
          Le groupe continue sans toi. Tu peux revenir quand tu veux.
        </AppText>
      ) : null}
      <View style={styles.row}>
        {live.myStatus ? (
          <Button
            title={hasLeft ? 'Je reviens' : 'Je rentre'}
            variant="outline"
            disabled={live.isSaving}
            onPress={() => void live.setPresence(hasLeft ? 'on_the_way' : 'left')}
            style={styles.flex}
            testID="btn-leave-outing"
          />
        ) : null}
        {live.canEnd ? (
          <Button
            title="Finir la sortie"
            variant="outline"
            disabled={live.isSaving}
            onPress={() => void live.finish()}
            style={styles.flex}
            testID="btn-finish-outing"
          />
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  exit: {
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
