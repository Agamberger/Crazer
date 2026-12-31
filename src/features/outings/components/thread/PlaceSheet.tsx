import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PlaceInfoSheet } from '@/features/carte/components/PlaceInfoSheet';
import { PlaceInfoTarget } from '@/features/carte/services/placeInfoService';
import { Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { openDirections } from '../../utils/openDirections';

export interface PlaceSheetProps {
  place: PlaceInfoTarget;
  /** Link to the maps app. */
  directions?: string | null;
  /** What can be done with the place; the sheet closes first. */
  action?: { title: string; disabled?: boolean; onPress: () => void };
  onClose: () => void;
}

/** The sheet of a place in an outing: photos, hours and reviews, with the choice at hand. */
export const PlaceSheet: React.FC<PlaceSheetProps> = ({ place, directions, action, onClose }) => (
  <PlaceInfoSheet
    place={place}
    onClose={onClose}
    actions={
      directions || action ? (
        <View style={styles.actions}>
          {directions ? (
            <Button
              title="Itinéraire"
              leftIcon="navigate"
              variant="outline"
              onPress={() => openDirections(directions)}
              style={styles.action}
              testID="btn-place-directions"
            />
          ) : null}
          {action ? (
            <Button
              title={action.title}
              disabled={action.disabled}
              onPress={() => {
                onClose();
                action.onPress();
              }}
              style={styles.action}
              testID="btn-place-action"
            />
          ) : null}
        </View>
      ) : undefined
    }
  />
);

const styles = StyleSheet.create({
  action: {
    flexGrow: 1,
  },
  actions: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
