import React from 'react';
import { Image, View } from 'react-native';
import { isOpenAt, usePlaceHours, usePlacePhotos } from '@/features/place-contributions';
import { AppText } from '@/shared/components';
import { makeStyles, radii, spacing } from '@/shared/theme';
import { useSavedPlaceId } from '../hooks/useSavedPlaceId';
import { PlaceItem } from '../types/carte';

const PHOTO_SIZE = 64;

const refuseToSave = (): Promise<string> =>
  Promise.reject(new Error('The small card never saves a place'));

export interface PlacePeekExtrasProps {
  place: PlaceItem;
}

/**
 * Photo and opening hours of a place on its small card, from Crazer (community photo, hours
 * confirmed by members) and OpenStreetMap (`opening_hours`) only: never Google content, which
 * only the full sheet shows. Renders nothing when there is neither.
 */
export const PlacePeekExtras: React.FC<PlacePeekExtrasProps> = ({ place }) => {
  const styles = useStyles();
  const placeId = useSavedPlaceId(place);
  const { photos } = usePlacePhotos({ placeId, resolvePlaceId: refuseToSave });
  const { confirmed } = usePlaceHours({ placeId, resolvePlaceId: refuseToSave, userId: null });
  const thumbnailUrl = photos.find((photo) => photo.thumbnailUrl)?.thumbnailUrl ?? null;
  const osmHours = place.osmDetails ? place.openingHours?.[0] : undefined;

  const hoursText = confirmed
    ? `🕒 ${isOpenAt(confirmed.periods, new Date()) ? 'Ouvert maintenant' : 'Fermé'} · confirmé ✓`
    : osmHours
      ? `🕒 ${osmHours}`
      : null;
  if (!thumbnailUrl && !hoursText) return null;

  return (
    <View style={styles.row} testID="place-peek-extras">
      {thumbnailUrl ? (
        <Image
          source={{ uri: thumbnailUrl }}
          style={styles.photo}
          accessibilityLabel={`Photo de ${place.title}`}
          testID="place-peek-photo"
        />
      ) : null}
      {hoursText ? (
        <AppText variant="caption" color="secondary" numberOfLines={2} testID="place-peek-hours">
          {hoursText}
        </AppText>
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  photo: {
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.md,
    height: PHOTO_SIZE,
    width: PHOTO_SIZE,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
}));
