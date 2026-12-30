import { useEffect, useMemo, useRef, useState } from 'react';
import { MapCamera } from '@/features/carte/components/MapViewComponent';
import { useAreaPlaces } from '@/features/carte/hooks/useAreaPlaces';
import { usePlaces } from '@/features/carte/hooks/usePlaces';
import { useMapStore } from '@/features/carte/store/useMapStore';
import { MapRegion, PlaceCategoryFilter, PlaceItem } from '@/features/carte/types/carte';
import { MapVisibleArea } from '@/features/carte/utils/leafletMap';
import { toMapPinPlace } from '@/features/carte/utils/mapPins';
import { findSamePlace } from '@/features/carte/utils/placeMerge';
import { capTilePlaces } from '@/features/carte/utils/tilePois';
import { OutingPlace } from '../types/thread';
import { toPlaceItem } from '../utils/outingPlaceItem';
import { locatedPlaces, regionOf } from '../utils/threadUtils';
import { usePlaceIdeas } from './usePlaceIdeas';

const NEARBY_ZOOM = 15;
/** Close enough for the names of the places not to overlap. */
const SINGLE_PLACE_ZOOM = 16;
const FOUND_PLACE_ZOOM = 17;
/** The best known places on screen: zooming in shows the others. */
const MAX_OTHER_PLACES = 40;

export interface UsePlacePickerResult {
  /** Places drawn on the map. */
  pins: PlaceItem[];
  camera: MapCamera;
  selected: PlaceItem | null;
  /** Selects the place of a pin, without moving the map. */
  selectPin: (pin: PlaceItem) => void;
  /** Selects a place found by its name, and moves the map to it. */
  selectFound: (place: PlaceItem) => void;
  moveTo: (area: MapVisibleArea) => void;
  showTilePlaces: (places: PlaceItem[]) => void;
  category: PlaceCategoryFilter;
  setCategory: (category: PlaceCategoryFilter) => void;
  query: string;
  setQuery: (query: string) => void;
  found: PlaceItem[];
  isSearching: boolean;
}

/**
 * State of the map a place is picked on. It opens on the places of the outing, else around the
 * user, whose position is only asked for in that case.
 *
 * @param around - places of the outing
 * @param proposed - places the group already has to choose from, always drawn
 * @param firstCategory - category the map opens on
 */
export const usePlacePicker = (
  around: ReadonlyArray<OutingPlace>,
  proposed: ReadonlyArray<OutingPlace>,
  firstCategory: PlaceCategoryFilter,
): UsePlacePickerResult => {
  // Kept from the opening: the map must not move when somebody else adds a place.
  const [outingRegion] = useState<MapRegion | null>(() => {
    const located = locatedPlaces(around);
    if (located.length === 0) return null;
    const region = regionOf(located);
    return located.length === 1 ? { ...region, zoomLevel: SINGLE_PLACE_ZOOM } : region;
  });
  const userLocation = useMapStore((state) => state.userLocation);
  const lastRegion = useMapStore((state) => state.centerRegion);
  const { requestLocation } = usePlaces();
  const { places, loadArea, showTilePlaces } = useAreaPlaces();
  const [selected, setSelected] = useState<PlaceItem | null>(null);
  const [focus, setFocus] = useState<MapRegion | null>(null);
  const [category, setCategory] = useState(firstCategory);
  const [query, setQuery] = useState('');
  const [area, setArea] = useState<MapVisibleArea | null>(null);
  const { places: found, isSearching } = usePlaceIdeas(query, area);

  const needsLocation = useRef(!outingRegion && !userLocation);
  useEffect(() => {
    if (!needsLocation.current) return;
    needsLocation.current = false;
    void requestLocation();
  }, [requestLocation]);

  const drawn = useMemo(() => {
    const known = locatedPlaces(proposed).map(toPlaceItem);
    const others = places.filter(
      (place) =>
        (category === 'all' || place.category === category) &&
        !known.some(({ id }) => id === place.id) &&
        !findSamePlace(known, place),
    );
    const all = [...known, ...capTilePlaces(others, selected?.id ?? null, MAX_OTHER_PLACES)];
    return selected && !all.some(({ id }) => id === selected.id) ? [selected, ...all] : all;
  }, [places, proposed, selected, category]);
  const pins = useMemo(() => drawn.map(toMapPinPlace), [drawn]);

  const center =
    focus ??
    outingRegion ??
    (userLocation ? { ...userLocation, zoomLevel: NEARBY_ZOOM } : lastRegion);

  return {
    pins,
    camera: { center, selectedPlaceId: selected?.id ?? null },
    selected,
    selectPin: (pin) => setSelected(drawn.find(({ id }) => id === pin.id) ?? null),
    selectFound: (place) => {
      setSelected(place);
      setFocus({
        latitude: place.latitude,
        longitude: place.longitude,
        zoomLevel: FOUND_PLACE_ZOOM,
      });
      setQuery('');
    },
    moveTo: (visible) => {
      setArea(visible);
      loadArea(visible);
    },
    showTilePlaces,
    category,
    setCategory,
    query,
    setQuery,
    found,
    isSearching,
  };
};
