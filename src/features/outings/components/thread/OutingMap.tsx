import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MapViewComponent } from '@/features/carte/components/MapViewComponent';
import { PlaceItem, PlaceCategoryFilter } from '@/features/carte/types/carte';
import { AppModal, AppText, Button } from '@/shared/components';
import { radii, spacing } from '@/shared/theme';
import { OutingPlace } from '../../types/thread';
import { LocatedPlace, locatedPlaces, regionOf } from '../../utils/threadUtils';

export interface OutingMapProps {
  places: OutingPlace[];
}

const MAP_CATEGORIES: ReadonlyArray<PlaceCategoryFilter> = [
  'resto',
  'bar',
  'activite',
  'nature',
  'culture',
];

const toPlaceItem = (place: LocatedPlace): PlaceItem => ({
  id: place.id,
  title: place.name ?? 'Lieu',
  category: MAP_CATEGORIES.find((category) => category === place.category) ?? 'activite',
  latitude: place.latitude,
  longitude: place.longitude,
  address: place.address ?? '',
  rating: 0,
  reviewsCount: 0,
});

/**
 * Places of the outing (steps, options and wishes) on a map: a still preview that lets the
 * thread scroll, and a full page to explore it. Hidden while no place has a known position.
 */
export const OutingMap: React.FC<OutingMapProps> = ({ places }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<PlaceItem | null>(null);
  const located = useMemo(() => locatedPlaces(places), [places]);
  const items = useMemo(() => located.map(toPlaceItem), [located]);
  const center = useMemo(() => (located.length > 0 ? regionOf(located) : null), [located]);

  if (!center) return null;

  return (
    <View testID="outing-map">
      <View style={styles.preview} pointerEvents="none">
        <MapViewComponent places={items} camera={{ center, selectedPlaceId: null }} />
      </View>
      <Button
        title={`Voir la carte · ${items.length} lieu${items.length > 1 ? 'x' : ''}`}
        leftIcon="map-outline"
        variant="ghost"
        size="sm"
        onPress={() => setIsOpen(true)}
        testID="btn-open-map"
      />
      <AppModal
        visible={isOpen}
        onClose={() => setIsOpen(false)}
        variant="slideOver"
        title="Carte de la sortie"
        testID="outing-map-page"
      >
        <View style={styles.page}>
          <MapViewComponent
            places={items}
            onSelectPlace={setSelected}
            camera={{ center, selectedPlaceId: selected?.id ?? null }}
          />
        </View>
        {selected ? (
          <View style={styles.selected} testID="outing-map-selected">
            <AppText weight="semibold">{selected.title}</AppText>
            {selected.address ? <AppText color="secondary">{selected.address}</AppText> : null}
          </View>
        ) : null}
      </AppModal>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    borderRadius: radii.xl,
    flex: 1,
    overflow: 'hidden',
  },
  preview: {
    borderRadius: radii.xl,
    height: 180,
    overflow: 'hidden',
  },
  selected: {
    paddingVertical: spacing.md,
  },
});
