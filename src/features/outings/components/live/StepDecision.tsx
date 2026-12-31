import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { UsePlacePickResult } from '../../hooks/usePlacePick';
import { StepOption, ThreadStep } from '../../types/thread';
import { keepPlaceLabel } from '../../utils/liveTicketUtils';
import { canSplitUp } from '../../utils/threadUtils';
import { KeepButton, PickSwitch } from '../group/PickSwitch';

export interface StepDecisionProps {
  item: Extract<ThreadStep, { kind: 'poll' }>;
  thread: UseOutingThreadResult;
  pick: UsePlacePickResult;
  disabled: boolean;
}

/**
 * What the organizer decides under the places: the final choice, picked in the list, or going
 * separate ways. A place alone in the list is kept at once.
 */
export const StepDecision: React.FC<StepDecisionProps> = ({ item, thread, pick, disabled }) => {
  const { step, options } = item;
  const isPicking = pick.stepId === step.id;
  const onlyPlace = options.length === 1 && !isPicking ? options[0].option : null;

  const keep = async (place: StepOption | null) => {
    if (place && (await thread.decideStep(step.id, place.id))) pick.stop();
  };

  return (
    <View style={styles.container} testID={`step-decision-${step.id}`}>
      {onlyPlace ? (
        <KeepButton
          title={keepPlaceLabel(onlyPlace)}
          canKeep
          disabled={disabled}
          onPress={() => void keep(onlyPlace)}
        />
      ) : (
        <PickSwitch
          isPicking={isPicking}
          title="Sélectionner le choix final"
          startVariant="primary"
          keepTitle={keepPlaceLabel(pick.option)}
          canKeep={pick.option !== null}
          isSaving={disabled}
          onKeep={() => void keep(pick.option)}
          onStart={() => pick.start(item)}
          onStop={pick.stop}
        />
      )}
      {canSplitUp(options) && !isPicking ? (
        <Button
          title="Se séparer"
          variant="outline"
          fullWidth
          disabled={disabled}
          onPress={() => void thread.decideStep(step.id, null)}
          testID="btn-step-split"
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
