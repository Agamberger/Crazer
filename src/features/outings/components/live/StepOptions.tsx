import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { UsePlacePickResult } from '../../hooks/usePlacePick';
import { OptionView, ThreadStep } from '../../types/thread';
import { attendingMembers } from '../../utils/availabilityUtils';
import { leadingIds } from '../../utils/groupTicketUtils';
import { wishIllustration } from '../../utils/illustrationUtils';
import { keepPlaceLabel, stepTheme } from '../../utils/liveTicketUtils';
import { VoteList } from '../group/VoteList';
import { PickSwitch } from '../group/PickSwitch';
import { VoteRowData } from '../group/VoteRow';

export interface StepOptionsProps {
  item: Extract<ThreadStep, { kind: 'poll' | 'split' }>;
  /** Question above the options. */
  title: string;
  thread: UseOutingThreadResult;
  pick: UsePlacePickResult;
  isOrganizer: boolean;
  disabled: boolean;
  onPropose: () => void;
  /** Opens the map to choose a place, or propose one. */
  onOpenMap: () => void;
}

/** Where to go for a step: the options fill up with the votes, or are one group each. */
export const StepOptions: React.FC<StepOptionsProps> = ({
  item,
  title,
  thread,
  pick,
  isOrganizer,
  disabled,
  onPropose,
  onOpenMap,
}) => {
  const { step } = item;
  const isSplit = item.kind === 'split';
  const isPicking = pick.stepId === step.id && !isSplit;
  const total = attendingMembers(thread.members).length;
  const views: ReadonlyArray<OptionView> = isSplit
    ? item.groups.map((group) => ({ ...group, voters: group.members }))
    : item.options;
  const leaders = isSplit
    ? []
    : leadingIds(views.map(({ option, voters }) => ({ id: option.id, count: voters.length })));
  const canSplit = !isSplit && views.filter(({ voters }) => voters.length > 0).length > 1;

  const press = ({ option, isMine }: OptionView) => {
    if (isPicking) {
      pick.select(option.id);
    } else if (!isSplit || !isMine) {
      void thread.chooseOption(option.id, !isMine);
    }
  };

  const keep = async () => {
    if (pick.option && (await thread.decideStep(step.id, pick.option.id))) pick.stop();
  };

  const rows = views.map((view, index): VoteRowData => {
    const { option, place, voters, isMine } = view;
    const detail = isSplit ? `Groupe ${index + 1}` : (place?.address ?? undefined);
    return {
      id: option.id,
      title: option.title,
      detail,
      spokenTitle: [option.title, detail].filter(Boolean).join(', '),
      illustrations: [wishIllustration(stepTheme(item), true)],
      voters,
      total,
      isLeading: leaders.includes(option.id),
      isChecked: isPicking ? pick.option?.id === option.id : isMine,
      onPress: () => press(view),
      testID: `option-${option.id}`,
    };
  });

  const action = (label: string, onPress: () => void, id: string) => (
    <Button
      title={label}
      variant="outline"
      disabled={disabled}
      onPress={onPress}
      style={styles.action}
      testID={`btn-step-${id}`}
    />
  );

  return (
    <View style={styles.container} testID={`step-options-${step.id}`}>
      <AppText variant="h3" accessibilityRole="header">
        {title}
      </AppText>
      {isPicking ? <AppText color="secondary">Coche le lieu à garder pour tous.</AppText> : null}
      {rows.length > 0 ? (
        <VoteList rows={rows} disabled={disabled} />
      ) : (
        <AppText color="secondary">Pas encore d’idée. Vous pouvez aussi voir sur place.</AppText>
      )}
      {isPicking ? null : (
        <View style={styles.actions}>
          {isSplit ? null : (
            <>
              {action('Une idée', onPropose, 'propose')}
              {action('Sur la carte', onOpenMap, 'map')}
            </>
          )}
          {isOrganizer && canSplit
            ? action('Se séparer', () => void thread.decideStep(step.id, null), 'split')
            : null}
          {isOrganizer && isSplit
            ? action('Rester ensemble', () => void thread.reopenStep(step.id), 'reopen')
            : null}
        </View>
      )}
      {isOrganizer && !isSplit && rows.length > 0 ? (
        <PickSwitch
          isPicking={isPicking}
          title="Choisir pour tous"
          keepTitle={keepPlaceLabel(pick.option)}
          canKeep={pick.option !== null}
          disabled={disabled}
          onStart={() => pick.start(item)}
          onKeep={() => void keep()}
          onStop={pick.stop}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  /** Two per line. */
  action: {
    flexBasis: '40%',
    flexGrow: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  container: {
    gap: spacing.sm,
  },
});
