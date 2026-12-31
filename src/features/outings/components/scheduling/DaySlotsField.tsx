import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, TimeRange, TimeRangeField } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { freeMomentRange } from '../../utils/momentUtils';
import { formatSlots } from '../../utils/slotUtils';

export interface DaySlotsFieldProps {
  /** Separate slots of one day, at least one. */
  slots: ReadonlyArray<TimeRange>;
  onChange: (slots: TimeRange[]) => void;
  testID: string;
}

/** Hours of one day: one slot, or several with a break between them. */
export const DaySlotsField: React.FC<DaySlotsFieldProps> = ({ slots, onChange, testID }) => {
  const free = freeMomentRange(slots);
  return (
    <View style={styles.container}>
      {slots.map((slot, index) => {
        const slotTestID = index === 0 ? testID : `${testID}-${index + 1}`;
        return (
          <View key={slotTestID} style={styles.row}>
            <View style={styles.field}>
              <TimeRangeField
                value={slot}
                onChange={(range) => onChange(slots.map((s, i) => (i === index ? range : s)))}
                testID={slotTestID}
              />
            </View>
            {slots.length > 1 ? (
              <IconButton
                icon="close"
                variant="ghost"
                accessibilityLabel={`Retirer ${formatSlots([slot])}`}
                onPress={() => onChange(slots.filter((_slot, i) => i !== index))}
                testID={`${slotTestID}-remove`}
              />
            ) : null}
          </View>
        );
      })}
      {free ? (
        <Button
          title="Ajouter un créneau"
          variant="ghost"
          size="sm"
          leftIcon="add"
          onPress={() => onChange([...slots, free])}
          style={styles.add}
          testID={`${testID}-add`}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  add: {
    alignSelf: 'flex-start',
    minHeight: 44,
  },
  container: {
    gap: spacing.xs,
  },
  field: {
    flex: 1,
  },
  row: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.xs,
  },
});
