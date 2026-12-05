import React from 'react';
import { Animated, View } from 'react-native';
import { AppText, Badge, Button, IconButton } from '@/shared/components';
import { makeStyles, radii, spacing } from '@/shared/theme';
import { getPlaceCategoryLabel } from '../constants';
import { useSwipeUp } from '../hooks/useSwipeUp';
import { PlaceItem } from '../types/carte';
import { capturePointerOutsideButtons } from '../utils/pointerCapture';
import { PlaceOpenBadge } from './PlaceDetailHeader';

export interface PlacePeekCardProps {
  place: PlaceItem;
  /** Opens the full-screen sheet (button, handle tap or swipe up). */
  onOpen: () => void;
  /** Clears the selection. */
  onClose: () => void;
}

/**
 * Small card of the selected place over the map: its title and short info. Dragged up, it grows
 * taller in place (its bottom stays put); swiping it up or tapping it opens the full-screen sheet. A Google place shows no Google content here (Google Maps Platform EEA
 * terms): only its full-screen `GooglePlaceSheet`, away from the map, does.
 */
export const PlacePeekCard: React.FC<PlacePeekCardProps> = ({ place, onOpen, onClose }) => {
  const styles = useStyles();

  const { panHandlers, growth } = useSwipeUp(onOpen);

  return (
    <Animated.View
      {...panHandlers}
      onPointerDown={(event) =>
        capturePointerOutsideButtons(event.currentTarget, event.target, event.nativeEvent.pointerId)
      }
      style={styles.card}
      testID="place-peek-card"
    >
      <View style={styles.handleArea} testID="place-peek-handle">
        <View style={styles.handle} />
      </View>
      <View style={styles.row}>
        <View style={styles.texts}>
          {place.googlePlaceId ? <GooglePlacePeek /> : <PlacePeekInfo place={place} />}
        </View>
        <IconButton
          icon="close"
          size="sm"
          onPress={onClose}
          accessibilityLabel="Désélectionner le lieu"
          testID="place-peek-close"
        />
      </View>
      <Animated.View style={{ height: growth }} testID="place-peek-grow" />
      <Button title="Voir la fiche" size="sm" onPress={onOpen} testID="place-peek-open" />
    </Animated.View>
  );
};

const GooglePlacePeek: React.FC = () => (
  <>
    <AppText weight="semibold">📍 Lieu choisi</AppText>
    <AppText variant="caption" color="secondary">
      Photos, horaires et avis sur sa fiche.
    </AppText>
  </>
);

const PlacePeekInfo: React.FC<{ place: PlaceItem }> = ({ place }) => {
  const styles = useStyles();

  const category = getPlaceCategoryLabel(place.category);
  return (
    <>
      <View style={styles.badges}>
        <Badge label={category.name} tone={category.badgeTone} />
        <PlaceOpenBadge isOpenNow={place.isOpenNow} />
      </View>
      <AppText variant="h3" weight="bold" numberOfLines={1}>
        {place.title}
      </AppText>
      {place.address ? (
        <AppText variant="bodySmall" color="secondary" numberOfLines={1}>
          📍 {place.address}
        </AppText>
      ) : null}
      {place.rating > 0 ? (
        <AppText variant="caption" testID="place-peek-rating">
          ⭐ {place.rating.toFixed(1)} ({place.reviewsCount} avis)
        </AppText>
      ) : null}
    </>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  badges: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    elevation: 8,
    gap: spacing.sm,
    marginHorizontal: spacing.sm,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.md,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    userSelect: 'none',
  },
  handle: {
    backgroundColor: colors.border,
    borderRadius: 3,
    height: 5,
    width: 44,
  },
  handleArea: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  row: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
}));
