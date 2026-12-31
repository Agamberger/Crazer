import React from 'react';
import { PlaceNameLabel, StoredPlaceRef } from '@/features/carte/components/PlaceNameLabel';
import { AppText } from '@/shared/components';
import { isSameWish } from '../../utils/wishUtils';

export interface PlaceLineProps {
  /** Title already shown above the place. */
  title: string;
  place: StoredPlaceRef;
}

/** Place under a title: its name and address, or its address alone when the title is its name. */
export const PlaceLine: React.FC<PlaceLineProps> = ({ title, place }) => {
  if (place.googlePlaceId || !place.name || !isSameWish(place.name, title)) {
    return <PlaceNameLabel place={place} showAddress />;
  }
  return place.address ? (
    <AppText variant="bodySmall" color="secondary">{`📍 ${place.address}`}</AppText>
  ) : null;
};
