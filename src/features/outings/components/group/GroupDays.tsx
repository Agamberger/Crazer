import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, formatTimeLabel } from '@/shared/components';
import { ILLUSTRATION_COLORS, spacing } from '@/shared/theme';
import { UseGroupDecisionResult } from '../../hooks/useGroupDecision';
import { DayKey, DayRecap, OutingMember } from '../../types/scheduling';
import { involvedMembers, keepDayLabel, leadingIds } from '../../utils/groupTicketUtils';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { MOMENT_ILLUSTRATIONS } from '../../utils/illustrationUtils';
import { momentsOfRange } from '../../utils/momentUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { PickSwitch } from './PickSwitch';
import { VoteList } from './VoteList';
import { VoteRowData } from './VoteRow';

export interface GroupDaysProps {
  startDate: string | null;
  recaps: ReadonlyArray<DayRecap>;
  members: ReadonlyArray<OutingMember>;
  userId: string;
  isOrganizer: boolean;
  disabled: boolean;
  decision: UseGroupDecisionResult;
  onToggleDay: (day: DayKey) => void;
  /** Days and hours in detail. */
  onOpenDetails: () => void;
}

const slotLabel = ({ commonSlot, availableMembers }: DayRecap): string | undefined => {
  if (commonSlot) {
    return `${formatTimeLabel(commonSlot.start)} – ${formatTimeLabel(commonSlot.end)}`;
  }
  return availableMembers.length > 0 ? 'Pas de créneau commun' : undefined;
};

/** « Quand » of the ticket: the days filled with the people who are free, or the chosen date. */
export const GroupDays: React.FC<GroupDaysProps> = ({
  startDate,
  recaps,
  members,
  userId,
  isOrganizer,
  disabled,
  decision,
  onToggleDay,
  onOpenDetails,
}) => {
  const { isPicking } = decision;
  const canPick = isOrganizer && recaps.filter(({ commonSlot }) => commonSlot).length > 1;
  const total = involvedMembers(members).length;
  const involved = recaps.map((recap) => ({
    recap,
    voters: involvedMembers(recap.availableMembers),
  }));
  const leaders = leadingIds(
    involved.map(({ recap, voters }) => ({ id: recap.day, count: voters.length })),
  );

  const rows = involved.map(({ recap, voters }): VoteRowData => {
    const { day, commonSlot } = recap;
    const detail = slotLabel(recap);
    return {
      id: day,
      title: formatLongDay(day),
      detail,
      spokenTitle: [formatLongDay(day), detail].filter(Boolean).join(', '),
      illustrations: commonSlot
        ? momentsOfRange(commonSlot).map((moment) => MOMENT_ILLUSTRATIONS[moment])
        : [{ icon: 'calendar', color: ILLUSTRATION_COLORS.paper }],
      voters,
      total,
      isLeading: leaders.includes(day),
      isChecked: isPicking ? decision.day === day : voters.some((v) => v.userId === userId),
      isUnavailable: isPicking && commonSlot === null,
      onPress: () => (isPicking ? decision.pickDay(day) : onToggleDay(day)),
      testID: `when-${day}`,
    };
  });

  const detailsTitle = startDate
    ? isOrganizer
      ? 'Changer de jour'
      : 'Voir les horaires'
    : isOrganizer
      ? 'Jours et horaires'
      : 'Mes horaires';

  return (
    <View style={styles.container}>
      {startDate ? (
        <AppText variant="h2" testID="group-date">
          {formatOutingDate(startDate)}
        </AppText>
      ) : rows.length > 0 ? (
        <>
          {isPicking ? (
            <AppText color="secondary">Coche le jour à garder pour tous.</AppText>
          ) : null}
          <VoteList rows={rows} disabled={disabled} />
          {canPick || isPicking ? (
            <PickSwitch
              isPicking={isPicking}
              title="Garder un autre jour"
              keepTitle={keepDayLabel(
                decision.day,
                recaps.map(({ day }) => day),
              )}
              canKeep={decision.day !== null}
              isSaving={decision.isSaving}
              onKeep={decision.decideDay}
              onStart={decision.startPicking}
              onStop={decision.resetDay}
            />
          ) : null}
        </>
      ) : (
        <AppText color="secondary">Aucun jour proposé pour l’instant.</AppText>
      )}
      {isPicking ? null : (
        <Button
          title={detailsTitle}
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
