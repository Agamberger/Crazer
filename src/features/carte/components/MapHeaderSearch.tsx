import React from 'react';
import { View } from 'react-native';
import { AppText, SearchBar } from '@/shared/components';
import { makeStyles, spacing, typography } from '@/shared/theme';
import { PlaceCategoryFilter, PlaceItem } from '../types/carte';
import { useMapStore } from '../store/useMapStore';
import { usePlaceSearch } from '../hooks/usePlaceSearch';
import { findSamePlace } from '../utils/placeMerge';
import { CategoryFilterChips } from './CategoryFilterChips';
import { PlaceSearchResultsDropdown } from './PlaceSearchResultsDropdown';

/** Zoom of the map on a place or area found by the search. */
const SEARCH_RESULT_ZOOM = 17;

export interface MapHeaderSearchProps {
  /** Called with the place the user picked in the results, once selected on the map. */
  onSelectPlace?: (place: PlaceItem) => void;
}

/**
 * Search bar of the map and category filters. The search covers the places already on the map,
 * Crazer and OpenStreetMap (never Google). Picking a place selects it on the map, like a tap on
 * its pin, which opens its small card; picking an area (town, district, street) moves the map.
 */
export const MapHeaderSearch: React.FC<MapHeaderSearchProps> = ({ onSelectPlace }) => {
  const styles = useStyles();

  const selectedCategory = useMapStore((state) => state.selectedCategory);
  const setSelectedCategory = useMapStore((state) => state.setSelectedCategory);
  const setSelectedPlaceId = useMapStore((state) => state.setSelectedPlaceId);
  const setPlaces = useMapStore((state) => state.setPlaces);
  const setCenterRegion = useMapStore((state) => state.setCenterRegion);

  /** The place is already on the map (same id, or the same place under another id), or added. */
  const showPlace = (found: PlaceItem) => {
    const { places } = useMapStore.getState();
    const onMap = places.find((place) => place.id === found.id) ?? findSamePlace(places, found);
    const selected = onMap ?? found;
    if (!onMap) setPlaces([found, ...places]);

    setSelectedPlaceId(selected.id);
    setCenterRegion({
      latitude: selected.latitude,
      longitude: selected.longitude,
      zoomLevel: SEARCH_RESULT_ZOOM,
    });
    onSelectPlace?.(selected);
  };

  /** A town, district or street: the map moves there, no place is selected. */
  const showArea = (latitude: number, longitude: number) => {
    setSelectedPlaceId(null);
    setCenterRegion({ latitude, longitude, zoomLevel: 15 });
  };

  const {
    inputRef,
    searchQuery,
    hits,
    isSearching,
    isDropdownVisible,
    searchError,
    handleFocus,
    handleChangeText,
    handleClear,
    handleSelectHit,
  } = usePlaceSearch(showPlace, showArea);

  const handleSelectCategory = (cat: PlaceCategoryFilter) => {
    setSelectedCategory(cat);
  };

  return (
    <View style={styles.container}>
      <SearchBar
        ref={inputRef}
        value={searchQuery}
        onChangeText={handleChangeText}
        onClear={handleClear}
        onFocus={handleFocus}
        loading={isSearching}
        placeholder="Rechercher un lieu, resto, bar..."
        accessibilityLabel="Barre de recherche de lieux"
        containerStyle={styles.searchBar}
        style={styles.searchInput}
      />

      {isDropdownVisible ? (
        <PlaceSearchResultsDropdown hits={hits} onSelectHit={handleSelectHit} />
      ) : null}

      {searchError ? (
        <AppText
          variant="bodySmall"
          color="error"
          style={styles.searchError}
          testID="map-search-error"
        >
          {searchError}
        </AppText>
      ) : null}

      <CategoryFilterChips
        selectedCategory={selectedCategory}
        onSelectCategory={handleSelectCategory}
      />
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  container: {
    width: '100%',
    zIndex: 10,
  },

  searchBar: {
    backgroundColor: colors.surface,
    elevation: 4,
    height: 46,
    marginHorizontal: spacing.md,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  searchError: {
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  searchInput: {
    fontSize: typography.fontSizes.sm,
    ...typography.weight.regular,
  },
}));
