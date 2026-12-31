import React from 'react';
import { ILLUSTRATION_COLORS } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { UseGuestAnswerResult } from '../../hooks/useGuestAnswer';
import { OutingScheduling } from '../../types/scheduling';
import { memberSlotsByDay } from '../../utils/availabilityUtils';
import { MOMENT_ILLUSTRATIONS } from '../../utils/illustrationUtils';
import { formatMoments, momentsOfSlots } from '../../utils/momentUtils';
import { formatLongDay, formatShortDay } from '../../utils/proposalCalendarUtils';
import { ChoiceTileData, ChoiceTiles } from './ChoiceTiles';

export interface GuestDaysProps {
  outing: Pick<OutingRow, 'created_by'>;
  scheduling: OutingScheduling;
  choice: UseGuestAnswerResult;
  disabled: boolean;
}

/** The days proposed, with the moments of the organizer, to tick when the guest is free. */
export const GuestDays: React.FC<GuestDaysProps> = ({ outing, scheduling, choice, disabled }) => {
  const organizerSlots = memberSlotsByDay(scheduling.availabilities, outing.created_by);
  const tiles = [...scheduling.days].sort().map((day): ChoiceTileData => {
    const slots = organizerSlots[day];
    const moments = slots ? momentsOfSlots(slots) : [];
    const detail = slots ? formatMoments(moments) : undefined;
    return {
      id: day,
      title: formatShortDay(day),
      detail,
      accessibilityLabel: [formatLongDay(day), detail?.toLowerCase()].filter(Boolean).join(', '),
      illustrations: slots
        ? moments.map((moment) => MOMENT_ILLUSTRATIONS[moment])
        : [{ icon: 'calendar', color: ILLUSTRATION_COLORS.paper }],
      isSelected: choice.selectedDays.includes(day),
      onPress: () => choice.toggleDay(day),
      testID: `guest-day-${day}`,
    };
  });
  return <ChoiceTiles tiles={tiles} disabled={disabled} />;
};
