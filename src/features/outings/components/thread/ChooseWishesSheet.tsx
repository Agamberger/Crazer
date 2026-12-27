import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { AppModal, AppText, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { ActivityResult } from '../../types/activities';
import { SelectRow } from './SelectRow';

export interface ChooseWishesSheetProps {
  wishes: ActivityResult[];
  onClose: () => void;
  /** Ids of the wishes to do, in the order they were picked. */
  onConfirm: (activityIds: string[]) => void;
}

/** The organizer keeps one wish, or several in the order they will be done. */
export const ChooseWishesSheet: React.FC<ChooseWishesSheetProps> = ({
  wishes,
  onClose,
  onConfirm,
}) => {
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) =>
    setPicked((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));

  return (
    <AppModal
      visible
      onClose={onClose}
      variant="sheet"
      title="On fait quoi ?"
      footer={
        <Button
          title={picked.length > 1 ? `Enchaîner ces ${picked.length} envies` : 'C’est décidé'}
          disabled={picked.length === 0}
          onPress={() => onConfirm(picked)}
          style={styles.flex}
          testID="btn-confirm-wishes"
        />
      }
      testID="choose-wishes"
    >
      <AppText color="secondary" style={styles.intro}>
        Garde ce qui rassemble le plus. Tu peux en choisir plusieurs, dans l’ordre.
      </AppText>
      <ScrollView style={styles.list} contentContainerStyle={styles.content}>
        {wishes.map(({ activity, acceptedUserIds }) => (
          <SelectRow
            key={activity.id}
            title={activity.title}
            detail={`${acceptedUserIds.length} en ${acceptedUserIds.length > 1 ? 'ont' : 'a'} envie`}
            mark={String(picked.indexOf(activity.id) + 1)}
            selected={picked.includes(activity.id)}
            onPress={() => toggle(activity.id)}
            testID={`pick-${activity.id}`}
          />
        ))}
      </ScrollView>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  intro: {
    marginBottom: spacing.md,
  },
  list: {
    maxHeight: 380,
  },
});
