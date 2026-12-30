import React from 'react';
import { AppText, formatTimeLabel } from '@/shared/components';
import { OutingRow } from '@/shared/types';
import { DayRecap } from '../../types/scheduling';
import { formatDayLabel } from '../../utils/availabilityUtils';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { ChoiceRow } from './ChoiceRow';
import { ThreadCard } from './ThreadCard';

export interface WhenCardProps {
  outing: OutingRow;
  recaps: DayRecap[];
}

const slotOf = ({ commonSlot, availableMembers }: DayRecap): string | undefined => {
  if (commonSlot) {
    return `${formatTimeLabel(commonSlot.start)} – ${formatTimeLabel(commonSlot.end)}`;
  }
  return availableMembers.length > 0 ? 'Pas de créneau commun' : undefined;
};

/** First card of the thread: the date, or the days the group is choosing from. */
export const WhenCard: React.FC<WhenCardProps> = ({ outing, recaps }) => {
  if (outing.start_date) {
    return (
      <ThreadCard
        mark="✓"
        tone="done"
        status="C’est calé"
        title={formatOutingDate(outing.start_date)}
        testID="thread-when"
      />
    );
  }

  return (
    <ThreadCard
      mark="?"
      tone="question"
      status="À choisir ensemble"
      title="Quand ?"
      testID="thread-when"
    >
      {recaps.length === 0 ? (
        <AppText color="secondary">Aucun jour proposé pour l’instant.</AppText>
      ) : null}
      {recaps.map((recap) => (
        <ChoiceRow
          key={recap.day}
          title={formatDayLabel(recap.day)}
          detail={slotOf(recap)}
          members={recap.availableMembers}
          emptyLabel="Personne pour l’instant"
          testID={`when-${recap.day}`}
        />
      ))}
    </ThreadCard>
  );
};
