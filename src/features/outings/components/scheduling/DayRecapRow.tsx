import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Avatar, Button, Card } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { DayRecap } from '../../types/scheduling';
import { formatDayLabel } from '../../utils/availabilityUtils';
import { keptMoment } from '../../utils/groupTicketUtils';
import { commonSlotsLabel } from '../../utils/slotUtils';

export interface DayRecapRowProps {
  recap: DayRecap;
  /** Shown to the organizer only, when the day has a common slot. */
  onChooseDay?: (recap: DayRecap) => void;
}

/** One candidate day: who is available and the common slots. */
export const DayRecapRow: React.FC<DayRecapRowProps> = ({ recap, onChooseDay }) => {
  const { commonSlot, availableMembers } = recap;
  const slotLabel = commonSlotsLabel(recap) ?? 'Personne de dispo';
  const moment = keptMoment([recap], recap.day);

  return (
    <Card style={styles.card} testID={`day-recap-${recap.day}`}>
      <View style={styles.header}>
        <AppText weight="semibold" style={styles.day}>
          {formatDayLabel(recap.day)}
        </AppText>
        <AppText color={commonSlot ? 'accent' : 'muted'} testID={`day-recap-slot-${recap.day}`}>
          {slotLabel}
        </AppText>
      </View>
      <View
        style={styles.avatars}
        accessibilityLabel={`Disponibles : ${availableMembers.map((m) => m.displayName).join(', ') || 'personne'}`}
      >
        {availableMembers.map((member) => (
          <Avatar
            key={member.userId}
            name={member.displayName}
            imageUrl={member.avatarUrl}
            size="xs"
          />
        ))}
        <AppText variant="caption" color="secondary">
          {availableMembers.length} dispo{availableMembers.length > 1 ? 's' : ''}
        </AppText>
      </View>
      {onChooseDay && commonSlot ? (
        <Button
          title={moment ? `Choisir ce jour, ${moment}` : 'Choisir ce jour'}
          size="sm"
          variant="secondary"
          onPress={() => onChooseDay(recap)}
          testID={`btn-choose-day-${recap.day}`}
        />
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  avatars: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    marginVertical: spacing.sm,
  },
  card: {
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  day: {
    textTransform: 'capitalize',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
