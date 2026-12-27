import React from 'react';
import { AppText, Button, formatTimeLabel } from '@/shared/components';
import { OutingRow } from '@/shared/types';
import { DayKey, DayRecap } from '../../types/scheduling';
import { formatDayLabel } from '../../utils/availabilityUtils';
import { formatOutingDate } from '../../utils/hubSummaryUtils';
import { CardActions } from './CardActions';
import { ChoiceRow } from './ChoiceRow';
import { ThreadCard } from './ThreadCard';

export interface WhenCardProps {
  outing: OutingRow;
  recaps: DayRecap[];
  /** Days the user is available. */
  myDays: DayKey[];
  isOrganizer: boolean;
  canTakePart: boolean;
  disabled: boolean;
  onToggleDay: (day: DayKey) => void;
  /** Days and slots in detail. */
  onOpenDetails: () => void;
  onDecide: () => void;
}

const slotOf = ({ commonSlot, availableMembers }: DayRecap): string | undefined => {
  if (commonSlot) {
    return `${formatTimeLabel(commonSlot.start)} – ${formatTimeLabel(commonSlot.end)}`;
  }
  return availableMembers.length > 0 ? 'Pas de créneau commun' : undefined;
};

/** First card of the thread: the date, or the days the group is choosing from. */
export const WhenCard: React.FC<WhenCardProps> = ({
  outing,
  recaps,
  myDays,
  isOrganizer,
  canTakePart,
  disabled,
  onToggleDay,
  onOpenDetails,
  onDecide,
}) => {
  const details = (title: string) => (
    <Button
      title={title}
      variant="outline"
      size="sm"
      onPress={onOpenDetails}
      accessibilityLabel={`${title} (Quand ?)`}
      testID="hub-row-when"
    />
  );

  if (outing.start_date) {
    return (
      <ThreadCard
        mark="✓"
        tone="done"
        status="C’est calé"
        title={formatOutingDate(outing.start_date)}
        action={details(isOrganizer ? 'Changer' : 'Horaires')}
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
          buttonLabel="Je peux"
          selected={myDays.includes(recap.day)}
          disabled={disabled}
          onToggle={canTakePart ? () => onToggleDay(recap.day) : undefined}
          testID={`when-${recap.day}`}
        />
      ))}
      {canTakePart ? (
        <CardActions>
          {details(isOrganizer ? 'Jours et horaires' : 'Mes horaires')}
          {isOrganizer && recaps.some((recap) => recap.commonSlot) ? (
            <Button title="Décider" size="sm" onPress={onDecide} testID="btn-decide-day" />
          ) : null}
        </CardActions>
      ) : null}
    </ThreadCard>
  );
};
