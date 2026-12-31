import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { UsePlacePickResult } from '../../hooks/usePlacePick';
import { LiveRole } from '../../types/liveTicket';
import { OptionView, ThreadStep } from '../../types/thread';
import { attendingMembers } from '../../utils/availabilityUtils';
import { wishIllustration } from '../../utils/illustrationUtils';
import { stepTheme } from '../../utils/liveTicketUtils';
import { choiceActionTitle, choiceSheetOf } from '../../utils/placeSheetUtils';
import { VoteList } from '../group/VoteList';
import { VoteRowData } from '../group/VoteRow';
import { StepDecision } from './StepDecision';

export interface StepOptionsProps {
  item: Extract<ThreadStep, { kind: 'poll' | 'split' }>;
  /** Above the options while the group votes; by default, the question of the step. */
  title?: string;
  thread: UseOutingThreadResult;
  pick: UsePlacePickResult;
  /** An invitee only reads the options. */
  role: LiveRole;
  /** Keeps a place for everybody. */
  canEdit: boolean;
  disabled: boolean;
  onPropose: () => void;
}

const defaultTitle = (item: StepOptionsProps['item'], isReadOnly: boolean): string => {
  if (item.kind === 'poll') return item.question;
  return isReadOnly ? 'En plusieurs groupes' : 'Choisis ton groupe';
};

interface HintContext {
  isPicking: boolean;
  isReadOnly: boolean;
  isSplit: boolean;
  count: number;
}

const optionsHint = ({ isPicking, isReadOnly, isSplit, count }: HintContext): string | null => {
  if (isPicking) return 'Coche le lieu à garder pour tous.';
  if (isSplit || count === 0) return null;
  if (isReadOnly) return 'Dis que tu viens pour voter.';
  return count > 1 ? 'Coche tous les lieux qui te tentent.' : null;
};

/** Where to go for a step: the options are ranked by votes, or are one group each. */
export const StepOptions: React.FC<StepOptionsProps> = ({
  item,
  title,
  thread,
  pick,
  role,
  canEdit,
  disabled,
  onPropose,
}) => {
  const { step } = item;
  const isReadOnly = role === 'invitee';
  const isSplit = item.kind === 'split';
  const isPicking = pick.stepId === step.id && !isSplit;
  const total = attendingMembers(thread.members).length;
  const views: ReadonlyArray<OptionView> = isSplit
    ? item.groups.map((group) => ({ ...group, voters: group.members }))
    : item.options;

  const press = ({ option, isMine }: OptionView) => {
    if (isPicking) {
      pick.select(option.id);
    } else if (!isSplit || !isMine) {
      void thread.chooseOption(option.id, !isMine);
    }
  };

  const rows = views.map((view, index): VoteRowData => {
    const { option, place, voters, isMine } = view;
    const detail = isSplit ? `Groupe ${index + 1}` : (place?.address ?? undefined);
    const isChecked = isPicking ? pick.option?.id === option.id : isMine;
    const splitAction = isMine ? null : 'Rejoindre';
    return {
      id: option.id,
      title: option.title,
      detail,
      spokenTitle: [option.title, detail].filter(Boolean).join(', '),
      illustration: wishIllustration(stepTheme(item), true),
      voters,
      total,
      isChecked,
      isIconHidden: true,
      onPress: () => press(view),
      sheet: choiceSheetOf(place, isSplit ? splitAction : choiceActionTitle(isPicking, isChecked)),
      testID: `option-${option.id}`,
    };
  });

  const hint = optionsHint({ isPicking, isReadOnly, isSplit, count: rows.length });

  return (
    <View style={styles.container} testID={`step-options-${step.id}`}>
      <AppText variant="h3" accessibilityRole="header">
        {isPicking ? 'Le choix final' : (title ?? defaultTitle(item, isReadOnly))}
      </AppText>
      {hint ? <AppText color="secondary">{hint}</AppText> : null}
      {rows.length > 0 ? (
        <VoteList
          key={item.kind}
          rows={rows}
          isSplit={isSplit}
          isReadOnly={isReadOnly}
          disabled={disabled}
        />
      ) : (
        <AppText color="secondary">Pas encore d’idée. Vous pouvez aussi voir sur place.</AppText>
      )}
      {isPicking || isSplit || isReadOnly ? null : (
        <Button
          title={rows.length > 0 ? 'Proposer un autre lieu' : 'Proposer un lieu'}
          leftIcon="add"
          variant="outline"
          fullWidth
          disabled={disabled}
          onPress={onPropose}
          testID="btn-step-propose"
        />
      )}
      {canEdit && item.kind === 'poll' && rows.length > 0 ? (
        <StepDecision item={item} thread={thread} pick={pick} disabled={disabled} />
      ) : null}
      {canEdit && isSplit ? (
        <Button
          title="Rester ensemble"
          variant="outline"
          fullWidth
          disabled={disabled}
          onPress={() => void thread.reopenStep(step.id)}
          testID="btn-step-reopen"
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
});
