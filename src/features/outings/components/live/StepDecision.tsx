import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { UsePlacePickResult } from '../../hooks/usePlacePick';
import { StepOption, ThreadStep } from '../../types/thread';
import { keepPlaceLabel, placeToKeep } from '../../utils/liveTicketUtils';
import { canSplitUp } from '../../utils/threadUtils';
import { KeepButton, PickToggle } from '../group/PickSwitch';

export interface StepDecisionProps {
  item: Extract<ThreadStep, { kind: 'poll' }>;
  thread: UseOutingThreadResult;
  pick: UsePlacePickResult;
  disabled: boolean;
}

/** What the organizer decides under the places: keep the leading one, another one, or split up. */
export const StepDecision: React.FC<StepDecisionProps> = ({ item, thread, pick, disabled }) => {
  const { step, options } = item;
  const isPicking = pick.stepId === step.id;
  const kept = isPicking ? pick.option : placeToKeep(options);

  const keep = async ({ id }: StepOption) => {
    if (await thread.decideStep(step.id, id)) pick.stop();
  };

  return (
    <View style={styles.container} testID={`step-decision-${step.id}`}>
      {isPicking || kept ? (
        <KeepButton
          title={keepPlaceLabel(kept)}
          canKeep={kept !== null}
          disabled={disabled}
          onPress={() => {
            if (kept) void keep(kept);
          }}
        />
      ) : null}
      {isPicking || options.length > 1 ? (
        <View style={styles.others}>
          <PickToggle
            isPicking={isPicking}
            title={kept ? 'Garder un autre' : 'Choisir pour tous'}
            size="sm"
            isSaving={disabled}
            onStart={() => pick.start(item)}
            onStop={pick.stop}
            style={styles.other}
          />
          {canSplitUp(options) && !isPicking ? (
            <Button
              title="Se séparer"
              variant="outline"
              size="sm"
              disabled={disabled}
              onPress={() => void thread.decideStep(step.id, null)}
              style={styles.other}
              testID="btn-step-split"
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  other: {
    flex: 1,
  },
  others: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
