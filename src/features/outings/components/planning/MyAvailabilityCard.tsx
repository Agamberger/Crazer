import React, { useState } from 'react';
import { AppText, Button, Card, isValidTimeRange, TimeRange } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { DEFAULT_TIME_RANGE } from '../../utils/availabilityUtils';
import { formatSlots, mergeSlots } from '../../utils/slotUtils';
import { DaySlotsField } from '../scheduling/DaySlotsField';

export interface MyAvailabilityCardProps {
  /** Current slots of the day, none when the user gave none. */
  slots: ReadonlyArray<TimeRange>;
  isSaving: boolean;
  onSave: (slots: TimeRange[]) => void;
}

const draftOf = (slots: ReadonlyArray<TimeRange>): TimeRange[] =>
  slots.length > 0 ? [...slots] : [DEFAULT_TIME_RANGE];

const CARD_STYLE = { gap: spacing.sm } as const;

/** Late arrival / early departure: the user adjusts their own hours of the day. */
export const MyAvailabilityCard: React.FC<MyAvailabilityCardProps> = ({
  slots,
  isSaving,
  onSave,
}) => {
  const savedHours = formatSlots(slots);
  const [draftedFrom, setDraftedFrom] = useState(savedHours);
  const [draft, setDraft] = useState<TimeRange[]>(() => draftOf(slots));

  if (draftedFrom !== savedHours) {
    setDraftedFrom(savedHours);
    setDraft(draftOf(slots));
  }

  const isUnchanged = formatSlots(mergeSlots(draft)) === savedHours;

  return (
    <Card style={CARD_STYLE} testID="planning-my-availability">
      <AppText weight="semibold">Mes horaires ce jour-là</AppText>
      <AppText variant="bodySmall" color="secondary">
        Tu arrives plus tard ou tu pars plus tôt ? Indique-le : le planning de tout le monde se met
        à jour.
      </AppText>
      <DaySlotsField slots={draft} onChange={setDraft} testID="planning-my-slot" />
      <Button
        title="Enregistrer mes horaires"
        variant="secondary"
        loading={isSaving}
        disabled={isUnchanged || !draft.every(isValidTimeRange)}
        onPress={() => onSave(draft)}
        testID="btn-save-my-slot"
      />
    </Card>
  );
};
