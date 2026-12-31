import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';
import { HourChange, LiveRole } from '../../types/liveTicket';
import { ThreadStep } from '../../types/thread';
import { stepDayLabel } from '../../utils/threadUtils';
import { StepSummaryRow } from './StepSummaryRow';

export interface LivePlanProps {
  steps: ReadonlyArray<ThreadStep>;
  /** Date of the outing: without one, the hours of the steps mean nothing. */
  startDate: string | null;
  role: LiveRole;
  onOpenStep: (stepId: string) => void;
  hourChangeOf: HourChange;
}

/** Before leaving: the whole programme, one line per step. */
export const LivePlan: React.FC<LivePlanProps> = ({
  steps,
  startDate,
  role,
  onOpenStep,
  hourChangeOf,
}) => (
  <View style={styles.list}>
    {steps.map((item, index) => {
      const { step } = item;
      const previous = steps[index - 1]?.step.scheduled_for ?? startDate;
      return (
        <StepSummaryRow
          key={step.id}
          item={item}
          hasDate={startDate !== null}
          day={previous ? stepDayLabel(step, previous) : undefined}
          role={role}
          onPress={() => onOpenStep(step.id)}
          onChangeHour={hourChangeOf(item)}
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
