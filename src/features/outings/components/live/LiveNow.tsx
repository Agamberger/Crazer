import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { HourChange } from '../../types/liveTicket';
import { ThreadStep } from '../../types/thread';
import { stepDayLabel } from '../../utils/threadUtils';
import { LiveStep, LiveStepProps } from './LiveStep';
import { PresenceLane } from './PresenceLane';
import { StepOptions } from './StepOptions';
import { StepSummaryRow } from './StepSummaryRow';

export interface LiveNowProps extends Omit<LiveStepProps, 'item'> {
  current: ThreadStep | undefined;
  next: ThreadStep | undefined;
  onOpenStep: (stepId: string) => void;
  hourChangeOf: HourChange;
}

/** « Ensuite, on mange où ? » */
const nextQuestion = (question: string): string =>
  `Ensuite, ${question.charAt(0).toLowerCase()}${question.slice(1)}`;

/** Where the group is: who is there, where to go, and what comes next. */
export const LiveNow: React.FC<LiveNowProps> = ({
  current,
  next,
  onOpenStep,
  hourChangeOf,
  ...step
}) => {
  const { thread, live, pick, role, canEdit, onOpenSheet } = step;
  const isChoosingHere = current?.kind === 'poll';
  const day =
    next && stepDayLabel(next.step, current?.step.scheduled_for ?? live.now.toISOString());

  return (
    <View style={styles.container}>
      <PresenceLane presence={live.presence} />
      {current ? <LiveStep item={current} {...step} /> : null}
      {next?.kind === 'poll' && !isChoosingHere ? (
        <StepOptions
          item={next}
          title={nextQuestion(next.question)}
          thread={thread}
          pick={pick}
          role={role}
          canEdit={canEdit}
          disabled={thread.isSaving || live.isSaving}
          onPropose={() => onOpenSheet({ kind: 'propose-option', stepId: next.step.id })}
        />
      ) : next ? (
        <View style={styles.next}>
          <AppText variant="h3" accessibilityRole="header">
            Ensuite
          </AppText>
          <StepSummaryRow
            item={next}
            hasDate
            day={day}
            role={role}
            onPress={() => onOpenStep(next.step.id)}
            onChangeHour={hourChangeOf(next)}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  next: {
    gap: spacing.sm,
  },
});
