import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { spacing } from '@/shared/theme';
import { OutingTargetKind, PlaceItem } from '../types/carte';
import { PlaceDetailActions } from './PlaceDetailActions';
import { PlaceDetailsBody } from './PlaceDetailsBody';
import { PlaceSheetFrame } from './PlaceSheetFrame';

export interface PlaceDetailsSheetProps {
  /** Place to show; the sheet is hidden while `null`. */
  place: PlaceItem | null;
  onClose: () => void;
  onAddToOuting: (place: PlaceItem) => void;
  onGetDirections: (place: PlaceItem) => void;
  isTargetMode: boolean;
  targetKind?: OutingTargetKind;
}

/**
 * Full-screen card of a place of the map, whatever way it was found (a pin on the map or the
 * search bar): Crazer, OpenStreetMap and Google data merged (see `PlaceDetailsBody`).
 */
export const PlaceDetailsSheet: React.FC<PlaceDetailsSheetProps> = ({
  place,
  onClose,
  onAddToOuting,
  onGetDirections,
  isTargetMode,
  targetKind,
}) => (
  <PlaceSheetFrame visible={place !== null} onClose={onClose} testID="place-sheet">
    <ScrollView contentContainerStyle={styles.content}>
      {place ? (
        <>
          <PlaceDetailsBody place={place} />
          <View style={styles.actions}>
            <PlaceDetailActions
              isTargetMode={isTargetMode}
              targetKind={targetKind}
              onGetDirections={() => onGetDirections(place)}
              onAddToOuting={() => onAddToOuting(place)}
            />
          </View>
        </>
      ) : null}
    </ScrollView>
  </PlaceSheetFrame>
);

const styles = StyleSheet.create({
  actions: {
    marginTop: spacing.md,
  },
  content: {
    gap: spacing.sm,
    padding: spacing.md,
  },
});
