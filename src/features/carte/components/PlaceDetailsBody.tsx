import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Loader } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { useMergedPlaceView } from '../hooks/useMergedPlaceView';
import { GooglePlacesError } from '../services/googlePlaces';
import { useMapStore } from '../store/useMapStore';
import { OutingTargetKind, PlaceItem } from '../types/carte';
import { osmElementOfTilePlaceId } from '../utils/osmElement';
import { GoogleAttribution } from './GoogleAttribution';
import { OsmAttribution } from './OsmAttribution';
import { OsmPlaceFacts } from './OsmPlaceFacts';
import { PlaceCommunityHours } from './PlaceCommunityHours';
import { PlaceCommunityPhotos } from './PlaceCommunityPhotos';
import { PlaceContactChips } from './PlaceContactChips';
import { PlaceDetailActions } from './PlaceDetailActions';
import { PlaceDetailHeader } from './PlaceDetailHeader';

export interface PlaceDetailsBodyProps {
  /** The Crazer / OSM place: it identifies the place, Google data is only displayed. */
  place: PlaceItem;
  onAddToOuting: (place: PlaceItem) => void;
  onGetDirections: (place: PlaceItem) => void;
  isTargetMode: boolean;
  targetKind?: OutingTargetKind;
}

/**
 * Content of the unified place sheet: Crazer community photos and hours, OpenStreetMap facts
 * and contact, and live Google data when Google knows the place, with the credit of every
 * source shown. Google data is displayed only (never stored, never used to save the place).
 */
export const PlaceDetailsBody: React.FC<PlaceDetailsBodyProps> = ({
  place,
  onAddToOuting,
  onGetDirections,
  isTargetMode,
  targetKind,
}) => {
  const { view, google } = useMergedPlaceView(place);
  const isSaved = useMapStore((state) => state.savedWaypoints.some((item) => item.id === place.id));
  const toggleSavedWaypoint = useMapStore((state) => state.toggleSavedWaypoint);
  const isOsmPlace = place.osmDetails !== undefined || osmElementOfTilePlaceId(place.id) !== null;
  const description = place.description?.trim();
  const showDescription = Boolean(description) && description !== view.address.trim();

  return (
    <>
      <PlaceDetailHeader
        place={{ ...place, priceRange: view.priceRange, isOpenNow: view.isOpenNow }}
        isSaved={isSaved}
        onToggleSaved={() => toggleSavedWaypoint(place)}
      />
      <PlaceCommunityPhotos place={place} photos={view.photos} />
      <AppText variant="h3" weight="bold">
        {place.title}
      </AppText>
      <AppText variant="bodySmall" color="secondary">
        📍 {view.address}
      </AppText>
      {view.rating > 0 ? (
        <AppText variant="bodySmall" testID="place-sheet-rating">
          ⭐ {view.rating.toFixed(1)} ({view.reviewsCount} avis)
        </AppText>
      ) : null}
      <PlaceContactChips
        phone={view.phone}
        website={view.website}
        socialLinks={place.osmDetails?.socialLinks}
      />
      {place.osmDetails ? <OsmPlaceFacts details={place.osmDetails} /> : null}
      <PlaceCommunityHours
        place={place}
        ownHours={{
          lines: view.openingHours,
          isOpenNow: view.isOpenNow,
          source: view.openingHoursSource,
        }}
      />
      {google.status === 'loading' ? (
        <Loader size="small" message="Recherche des infos Google…" testID="place-google-loading" />
      ) : null}
      {google.status === 'unavailable' && google.reason !== 'missing_key' ? (
        <AppText variant="caption" color="muted" testID="place-google-error">
          {new GooglePlacesError(google.reason).userMessage}
        </AppText>
      ) : null}
      {showDescription ? (
        <AppText variant="bodySmall" color="secondary">
          {description}
        </AppText>
      ) : null}
      <View style={styles.credits}>
        {view.hasGoogleData ? (
          <GoogleAttribution googleMapsUri={view.googleMapsUri} withCrazer />
        ) : null}
        {isOsmPlace ? <OsmAttribution /> : null}
      </View>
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
  credits: {
    gap: spacing.xs,
  },
});
