import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/shared/components';
import { spacing } from '@/shared/constants/theme';
import { useMapStore } from '../store/useMapStore';
import { OutingTargetKind, PlaceItem } from '../types/carte';
import { PlaceCommunityHours } from './PlaceCommunityHours';
import { PlaceCommunityPhotos } from './PlaceCommunityPhotos';
import { PlaceContactChips } from './PlaceContactChips';
import { PlaceDetailActions } from './PlaceDetailActions';
import { PlaceDetailHeader } from './PlaceDetailHeader';
import { PlaceSheetFrame } from './PlaceSheetFrame';

export interface PlaceSheetProps {
  /** Crazer or OSM place to show; the sheet is hidden while `null`. */
  place: PlaceItem | null;
  onClose: () => void;
  onAddToOuting: (place: PlaceItem) => void;
  onGetDirections: (place: PlaceItem) => void;
  isTargetMode: boolean;
  targetKind?: OutingTargetKind;
}

/**
 * Full-screen card of a Crazer or OpenStreetMap place: photos, category, rating, contact,
 * hours, description and the usual actions. Google places use `GooglePlaceSheet` instead.
 */
export const PlaceSheet: React.FC<PlaceSheetProps> = ({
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
        <PlaceSheetBody
          place={place}
          onAddToOuting={onAddToOuting}
          onGetDirections={onGetDirections}
          isTargetMode={isTargetMode}
          targetKind={targetKind}
        />
      ) : null}
    </ScrollView>
  </PlaceSheetFrame>
);

type PlaceSheetBodyProps = Omit<PlaceSheetProps, 'place' | 'onClose'> & { place: PlaceItem };

const PlaceSheetBody: React.FC<PlaceSheetBodyProps> = ({
  place,
  onAddToOuting,
  onGetDirections,
  isTargetMode,
  targetKind,
}) => {
  const isSaved = useMapStore((state) => state.savedWaypoints.some((item) => item.id === place.id));
  const toggleSavedWaypoint = useMapStore((state) => state.toggleSavedWaypoint);
  const description = place.description?.trim();
  const showDescription = Boolean(description) && description !== place.address.trim();

  return (
    <>
      <PlaceDetailHeader
        place={place}
        isSaved={isSaved}
        onToggleSaved={() => toggleSavedWaypoint(place)}
      />
      <PlaceCommunityPhotos place={place} />
      <AppText variant="h3" weight="bold">
        {place.title}
      </AppText>
      <AppText variant="bodySmall" color="secondary">
        📍 {place.address}
      </AppText>
      {place.rating > 0 ? (
        <AppText variant="bodySmall" testID="place-sheet-rating">
          ⭐ {place.rating.toFixed(1)} ({place.reviewsCount} avis)
        </AppText>
      ) : null}
      <PlaceContactChips phone={place.phone} website={place.website} />
      <PlaceCommunityHours place={place} />
      {showDescription ? (
        <AppText variant="bodySmall" color="secondary">
          {description}
        </AppText>
      ) : null}
      <View style={styles.actions}>
        <PlaceDetailActions
          isTargetMode={isTargetMode}
          targetKind={targetKind}
          onGetDirections={() => onGetDirections(place)}
          onAddToOuting={() => onAddToOuting(place)}
        />
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  actions: {
    marginTop: spacing.md,
  },
  content: {
    gap: spacing.sm,
    padding: spacing.md,
  },
});
