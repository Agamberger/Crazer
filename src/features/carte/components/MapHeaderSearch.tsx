import React from 'react';
import { View } from 'react-native';
import { AppText, SearchBar } from '@/shared/components';
import { makeStyles, spacing, typography } from '@/shared/theme';
import { PlaceCategoryFilter, PlaceItem } from '../types/carte';
import { useMapStore } from '../store/useMapStore';
import { usePlaceAutocomplete } from '../hooks/usePlaceAutocomplete';
import { GooglePlaceDetails, googlePlaceToPlaceItem } from '../services/googlePlaces';
import { findSamePlace } from '../utils/placeMerge';
import { CategoryFilterChips } from './CategoryFilterChips';
import { PlacePredictionsDropdown } from './PlacePredictionsDropdown';

export interface MapHeaderSearchProps {
  onSelectPlace?: (place: PlaceItem) => void;
  onSelectGooglePlace?: (place: PlaceItem) => void;
}

export const MapHeaderSearch: React.FC<MapHeaderSearchProps> = ({
  onSelectPlace,
  onSelectGooglePlace,
}) => {
  const styles = useStyles();

  const selectedCategory = useMapStore((state) => state.selectedCategory);
  const setSelectedCategory = useMapStore((state) => state.setSelectedCategory);
  const setSelectedPlaceId = useMapStore((state) => state.setSelectedPlaceId);
  const places = useMapStore((state) => state.places);
  const setPlaces = useMapStore((state) => state.setPlaces);
  const setCenterRegion = useMapStore((state) => state.setCenterRegion);

  const showPlaceDetails = (details: GooglePlaceDetails) => {
    const googlePlace = googlePlaceToPlaceItem(details);
    // The same place may already be on the map (Crazer or OpenStreetMap): link it to the
    // Google place instead of adding a second pin.
    const samePlace = findSamePlace(places, googlePlace);
    const selected: PlaceItem = samePlace
      ? {
          ...samePlace,
          googlePlaceId: googlePlace.googlePlaceId,
          googleMapsUri: googlePlace.googleMapsUri,
        }
      : googlePlace;

    if (samePlace) {
      setPlaces(places.map((place) => (place.id === samePlace.id ? selected : place)));
    } else if (!places.some((place) => place.id === selected.id)) {
      setPlaces([selected, ...places]);
    }

    setSelectedPlaceId(selected.id);
    setCenterRegion({
      latitude: selected.latitude,
      longitude: selected.longitude,
      zoomLevel: 15,
    });

    if (onSelectPlace) {
      onSelectPlace(selected);
    }
    if (onSelectGooglePlace) {
      onSelectGooglePlace(selected);
    }
  };

  /** A neighbourhood, street or town: the map moves there, no place is selected. */
  const showArea = (latitude: number, longitude: number) => {
    setSelectedPlaceId(null);
    setCenterRegion({ latitude, longitude, zoomLevel: 15 });
  };

  const {
    inputRef,
    searchQuery,
    predictions,
    isSearchingGoogle,
    isDropdownVisible,
    searchError,
    handleFocus,
    handleChangeText,
    handleClear,
    handleSelectPrediction,
  } = usePlaceAutocomplete(showPlaceDetails, showArea);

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
        loading={isSearchingGoogle}
        placeholder="Rechercher un lieu, resto, bar..."
        accessibilityLabel="Barre de recherche de lieux"
        containerStyle={styles.searchBar}
        style={styles.searchInput}
      />

      {isDropdownVisible ? (
        <PlacePredictionsDropdown
          predictions={predictions}
          onSelectPrediction={handleSelectPrediction}
        />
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
