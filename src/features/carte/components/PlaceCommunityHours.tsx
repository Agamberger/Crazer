import React, { useCallback } from 'react';
import { useAuth } from '@/features/auth';
import { PlaceHoursSection } from '@/features/place-contributions';
import { useSavedPlaceId } from '../hooks/useSavedPlaceId';
import { ensurePlaceExists } from '../services/placeService';
import { PlaceItem } from '../types/carte';
import { HoursSource } from '../types/placeView';

const SOURCE_LABELS: Record<HoursSource, string> = {
  google: 'Google Maps',
  osm: 'OpenStreetMap',
};

/** Name of the source of a place's own hours, revealed on demand. */
const sourceLabelOf = (place: PlaceItem): string | undefined => {
  if (place.googlePlaceId) return 'Google Maps';
  if (place.id.startsWith('osm-')) return 'OpenStreetMap';
  return undefined;
};

/** Hours of the merged sources (Google, else OSM), shown after the community hours. */
export interface PlaceOwnHours {
  lines?: string[];
  isOpenNow?: boolean;
  source?: HoursSource;
}

export interface PlaceCommunityHoursProps {
  /** Identifies the place (where proposals are saved). */
  place: PlaceItem;
  /** Hours to show after the community ones, instead of the place's own (merged sources). */
  ownHours?: PlaceOwnHours;
}

/**
 * Opening hours of a map place: community hours first (✓), the place's own source (Google
 * Maps or the stored data) as a fallback or one tap away. The place is saved on the first
 * proposal (`ensurePlaceExists`: a Google place keeps only its place ID).
 */
export const PlaceCommunityHours: React.FC<PlaceCommunityHoursProps> = ({ place, ownHours }) => {
  const { user } = useAuth();
  const placeId = useSavedPlaceId(place);
  const resolvePlaceId = useCallback(() => ensurePlaceExists(place, user?.id), [place, user?.id]);

  return (
    <PlaceHoursSection
      placeId={placeId}
      resolvePlaceId={resolvePlaceId}
      fallbackHours={ownHours ? ownHours.lines : place.openingHours}
      fallbackOpenNow={ownHours ? ownHours.isOpenNow : place.isOpenNow}
      fallbackSourceLabel={
        ownHours
          ? ownHours.source
            ? SOURCE_LABELS[ownHours.source]
            : undefined
          : sourceLabelOf(place)
      }
    />
  );
};
