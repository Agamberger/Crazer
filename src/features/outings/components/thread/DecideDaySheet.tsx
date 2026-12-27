import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { AppModal, AppText } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { DayRecap } from '../../types/scheduling';
import { DayRecapRow } from '../scheduling/DayRecapRow';

export interface DecideDaySheetProps {
  recaps: DayRecap[];
  pendingCount: number;
  onClose: () => void;
  onChoose: (recap: DayRecap) => void;
}

/** The organizer picks the day, the most available people first. */
export const DecideDaySheet: React.FC<DecideDaySheetProps> = ({
  recaps,
  pendingCount,
  onClose,
  onChoose,
}) => {
  const ranked = [...recaps].sort((a, b) => b.availableMembers.length - a.availableMembers.length);
  return (
    <AppModal visible onClose={onClose} variant="sheet" title="Quel jour ?" testID="decide-day">
      {pendingCount > 0 ? (
        <AppText color="secondary" style={styles.pending}>
          {pendingCount} {pendingCount > 1 ? 'amis n’ont' : 'ami n’a'} pas encore répondu.
        </AppText>
      ) : null}
      <ScrollView style={styles.list}>
        {ranked.map((recap) => (
          <DayRecapRow key={recap.day} recap={recap} onChooseDay={onChoose} />
        ))}
      </ScrollView>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  list: {
    maxHeight: 420,
  },
  pending: {
    marginBottom: spacing.md,
  },
});
