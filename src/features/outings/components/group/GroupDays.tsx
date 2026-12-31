import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseGroupDecisionResult } from '../../hooks/useGroupDecision';
import { UseMomentVotesResult } from '../../hooks/useMomentVotes';
import { OutingMember } from '../../types/scheduling';
import { involvedMembers, keepMomentLabel } from '../../utils/groupTicketUtils';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { isSameChoice } from '../../utils/momentVoteUtils';
import { DayPanelProps } from '../scheduling/DayPanel';
import { KeepButton, PickToggle } from './PickSwitch';
import { VoteCalendar } from './VoteCalendar';

export interface GroupDaysProps {
  startDate: string | null;
  moments: UseMomentVotesResult;
  members: ReadonlyArray<OutingMember>;
  userId: string;
  /** The stub already offers them the winner of the votes. */
  isOrganizer: boolean;
  /** Keeps a moment for everybody. */
  canChooseDay: boolean;
  now: Date;
  decision: UseGroupDecisionResult;
  /** Days and hours in detail. */
  onOpenDetails: () => void;
  onPanelShown: DayPanelProps['onShown'];
}

const detailsTitle = (hasDate: boolean, canChooseDay: boolean): string => {
  if (hasDate) return canChooseDay ? 'Changer de jour' : 'Voir les horaires';
  return canChooseDay ? 'Jours et horaires' : 'Mes horaires';
};

/** « Quand » of the ticket: the calendar with the votes of the group, or the chosen date. */
export const GroupDays: React.FC<GroupDaysProps> = ({
  startDate,
  moments,
  members,
  userId,
  isOrganizer,
  canChooseDay,
  now,
  decision,
  onOpenDetails,
  onPanelShown,
}) => {
  const { isPicking, choice } = decision;
  const { votes } = moments;
  const canPick = canChooseDay && votes.length > (isOrganizer ? 1 : 0);
  return (
    <View style={styles.container}>
      {startDate ? (
        <AppText variant="h2" testID="group-date">
          {formatOutingDate(startDate)}
        </AppText>
      ) : (
        <>
          {isPicking ? (
            <AppText color="secondary">Touche le moment à garder pour tous.</AppText>
          ) : null}
          <VoteCalendar
            votes={votes}
            total={involvedMembers(members).length}
            now={now}
            isMarked={(vote) =>
              isPicking
                ? isSameChoice(vote, choice)
                : vote.voters.some((voter) => voter.userId === userId)
            }
            keeping={
              isPicking
                ? {
                    choice,
                    button: (
                      <KeepButton
                        title={keepMomentLabel(
                          choice,
                          votes.map(({ day }) => day),
                        )}
                        canKeep={choice !== null}
                        isSaving={decision.isSaving}
                        onPress={decision.decideMoment}
                      />
                    ),
                  }
                : null
            }
            disabled={moments.isSaving || decision.isSaving}
            onPressMoment={
              isPicking ? decision.pickMoment : (tapped) => void moments.toggle(tapped)
            }
            onPanelShown={onPanelShown}
          />
          {canPick || isPicking ? (
            <PickToggle
              isPicking={isPicking}
              title={isOrganizer ? 'Garder un autre moment' : 'Garder un moment pour tous'}
              isSaving={decision.isSaving}
              onStart={decision.startPicking}
              onStop={decision.resetMoment}
            />
          ) : null}
        </>
      )}
      {isPicking ? null : (
        <Button
          title={detailsTitle(startDate !== null, canChooseDay)}
          variant="ghost"
          onPress={onOpenDetails}
          testID="hub-row-when"
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
});
