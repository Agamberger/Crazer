import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';
import { ThreadStep } from '../../types/thread';
import { stepDayLabel } from '../../utils/threadUtils';
import { StepSummaryRow } from './StepSummaryRow';

export interface LivePlanProps {
  steps: ReadonlyArray<ThreadStep>;
  startDate: string | null;
  onOpenStep: (stepId: string) => void;
}

/** Before leaving: the whole programme, one line per step. */
export const LivePlan: React.FC<LivePlanProps> = ({ steps, startDate, onOpenStep }) => (
  <View style={styles.list}>
    {steps.map((item, index) => {
      const previous = steps[index - 1]?.step.scheduled_for ?? startDate;
      return (
        <StepSummaryRow
          key={item.step.id}
          item={item}
          hasDate={startDate !== null}
          day={previous ? stepDayLabel(item.step, previous) : undefined}
          onPress={() => onOpenStep(item.step.id)}
        />
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
});
