import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapCamera } from '@/features/carte/components/MapViewComponent';
import { useAreaPlaces } from '@/features/carte/hooks/useAreaPlaces';
import { Coordinates, locateUser } from '@/features/carte/services/locationService';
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
  /** Loads the places of the area on screen. */
  loadArea: (area: MapVisibleArea) => void;
  /** The user looks somewhere: the map no longer goes to their position when it arrives. */
  stopFollowing: () => void;
  showTilePlaces: (places: PlaceItem[]) => void;
  category: PlaceCategoryFilter;
  setCategory: (category: PlaceCategoryFilter) => void;
  query: string;
  setQuery: (query: string) => void;
  found: PlaceItem[];
  isSearching: boolean;
}

/** Where the map opens, and whether the position of the user is then to be asked for. */
const openingRegion = (
  around: ReadonlyArray<OutingPlace>,
): { region: MapRegion; needsLocation: boolean } => {
  const located = locatedPlaces(around);
  if (located.length > 0) {
    const region = regionOf(located);
    return {
      region: located.length === 1 ? { ...region, zoomLevel: SINGLE_PLACE_ZOOM } : region,
      needsLocation: false,
    };
  }
  const { userLocation, centerRegion } = useMapStore.getState();
  return userLocation
    ? { region: { ...userLocation, zoomLevel: NEARBY_ZOOM }, needsLocation: false }
    : { region: centerRegion, needsLocation: true };
};

/**
 * State of the map a place is picked on. It opens on the places of the outing, else around the
 * user, whose position is only asked for in that case. The map tab stays where it is.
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
  const [opening] = useState(() => openingRegion(around));
  const [view, setView] = useState({ center: opening.region, version: 0 });
  const { places, loadArea, showTilePlaces } = useAreaPlaces();
  const [selected, setSelected] = useState<PlaceItem | null>(null);
  const [category, setCategory] = useState(firstCategory);
  const [query, setQuery] = useState('');
  const [area, setArea] = useState<MapVisibleArea | null>(null);
  const { places: found, isSearching } = usePlaceIdeas(query, area);

  const isFollowing = useRef(false);
  const stopFollowing = useCallback(() => {
    isFollowing.current = false;
  }, []);
  const goTo = useCallback(
    (center: MapRegion) => setView(({ version }) => ({ center, version: version + 1 })),
    [],
  );

  useEffect(() => {
    if (!opening.needsLocation) return undefined;
    isFollowing.current = true;
    const showUser = (position: Coordinates) => {
      useMapStore.getState().setUserLocation(position);
      if (isFollowing.current) goTo({ ...position, zoomLevel: NEARBY_ZOOM });
    };
    // Without a position, the map stays where it opened.
    locateUser(showUser).catch(() => undefined);
    return stopFollowing;
  }, [opening, goTo, stopFollowing]);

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

  return {
    pins,
    camera: { ...view, selectedPlaceId: selected?.id ?? null },
    selected,
    selectPin: (pin) => {
      stopFollowing();
      setSelected(drawn.find(({ id }) => id === pin.id) ?? null);
    },
    selectFound: (place) => {
      stopFollowing();
      setSelected(place);
      goTo({
        latitude: place.latitude,
        longitude: place.longitude,
        zoomLevel: FOUND_PLACE_ZOOM,
      });
      setQuery('');
    },
    stopFollowing,
    loadArea: (visible) => {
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
