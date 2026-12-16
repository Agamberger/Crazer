import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import {
  getGooglePlaceSummary,
  googlePlaceToPlaceItem,
} from '@/features/carte/services/googlePlaces';
import { useMapStore } from '@/features/carte/store/useMapStore';
import { PlaceItem, UNKNOWN_PLACE_ADDRESS } from '@/features/carte/types/carte';
import { selectedPlaceZoom } from '@/features/carte/utils/selectedPlaceZoom';
import { toast } from '@/shared/store/useToastStore';
import { ActivityPlace } from '../types/activities';

const UNAVAILABLE_MESSAGE = 'Impossible d’afficher ce lieu sur la carte.';

/**
 * Map item of the saved place of an activity. A Crazer or OpenStreetMap place carries its
 * position; a Google place only has its place ID, so its position is fetched live.
 *
 * @returns the item, or `null` when the place has no position
 */
export const toMapPlaceItem = async (place: ActivityPlace): Promise<PlaceItem | null> => {
  if (place.googlePlaceId) {
    const summary = await getGooglePlaceSummary(place.googlePlaceId);
    if (summary.latitude === null || summary.longitude === null) return null;
    return googlePlaceToPlaceItem(summary, place.id);
  }
  if (place.latitude === null || place.longitude === null) return null;
  return {
    id: place.id,
    title: place.name ?? 'Lieu',
    category: 'activite',
    latitude: place.latitude,
    longitude: place.longitude,
    address: place.address ?? UNKNOWN_PLACE_ADDRESS,
    rating: 0,
    reviewsCount: 0,
  };
};

/**
 * « 🗺️ Voir sur la carte »: selects the saved place of an activity on the map, centres the map
 * on it and opens the map tab. Reports a failure (no position, Google unreachable) with a toast.
 *
 * @returns the function to call with the place of the activity
 */
export const useShowPlaceOnMap = (): ((place: ActivityPlace) => Promise<boolean>) => {
  const router = useRouter();

  return useCallback(
    async (place: ActivityPlace) => {
      let item: PlaceItem | null = null;
      try {
        item = await toMapPlaceItem(place);
      } catch {
        item = null;
      }
      if (!item) {
        toast.error(UNAVAILABLE_MESSAGE, { title: 'Erreur' });
        return false;
      }

      const map = useMapStore.getState();
      map.setTargetOutingId(null);
      map.setSelectedCategory('all');
      map.setPlaces([...map.places.filter((existing) => existing.id !== item.id), item]);
      map.setSelectedPlaceId(item.id);
      map.setCenterRegion({
        latitude: item.latitude,
        longitude: item.longitude,
        zoomLevel: selectedPlaceZoom(null),
      });
      router.navigate('/(tabs)/carte');
      return true;
    },
    [router],
  );
};
