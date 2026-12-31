import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { AppModal, InlineAlert, Loader } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { usePlaceInfo } from '../hooks/usePlaceInfo';
import { PlaceInfoTarget } from '../services/placeInfoService';
import { PlaceDetailsBody } from './PlaceDetailsBody';

export interface PlaceInfoSheetProps {
  place: PlaceInfoTarget;
  onClose: () => void;
  /** Buttons under the sheet, always on screen. */
  actions?: React.ReactNode;
}

/** The sheet of a place as a full page, opened from anywhere but the map. */
export const PlaceInfoSheet: React.FC<PlaceInfoSheetProps> = ({ place, onClose, actions }) => {
  const info = usePlaceInfo(place);
  return (
    <AppModal
      visible
      onClose={onClose}
      variant="slideOver"
      title="Fiche du lieu"
      footer={actions}
      testID="place-info"
    >
      {info.status === 'loading' ? <Loader message="Chargement du lieu…" /> : null}
      {info.status === 'unavailable' ? (
        <InlineAlert message="Impossible d’afficher la fiche de ce lieu." />
      ) : null}
      {info.status === 'ready' ? (
        <ScrollView contentContainerStyle={styles.content}>
          <PlaceDetailsBody place={info.place} />
        </ScrollView>
      ) : null}
    </AppModal>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
});
