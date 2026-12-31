import React, { useEffect, useRef } from 'react';
import { Animated, Text, TouchableOpacity, View } from 'react-native';
import { makeStyles, typography } from '@/shared/theme';
import { PlaceItem } from '../types/carte';
import { CATEGORY_EMOJIS, MARKER_FADE_MS } from '../utils/leafletMap';
import { MapLibreMarker } from '../utils/mapLibreModule';

/** Diameter of a place pin (px). */
export const NATIVE_PIN_SIZE = 28;

export interface NativePlaceMarkerProps {
  place: PlaceItem;
  isSelected: boolean;
  /** Shown pin; a hidden one fades out and can't be pressed (zoomed out, or leaving the map). */
  isVisible: boolean;
  onSelect: (place: PlaceItem) => void;
}

/**
 * Small category pin of a place on the native MapLibre map, with its name underneath. A Google
 * place shows no name on the map (Google Maps Platform EEA terms). The pin fades in and out.
 */
const NativePlaceMarkerView: React.FC<NativePlaceMarkerProps> = ({
  place,
  isSelected,
  isVisible,
  onSelect,
}) => {
  const styles = useStyles();

  const emoji = CATEGORY_EMOJIS[place.category] || CATEGORY_EMOJIS.all;
  const showName = !place.googlePlaceId;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: isVisible ? 1 : 0,
      duration: MARKER_FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [isVisible, opacity]);

  return (
    <MapLibreMarker
      id={place.id}
      lngLat={[place.longitude, place.latitude]}
      coordinate={[place.longitude, place.latitude]}
      // The pin is at the top of the marker: its center stays on the place.
      anchor="top"
      offset={[0, -NATIVE_PIN_SIZE / 2]}
    >
      <AnimatedTouchable
        style={[styles.container, { opacity }]}
        onPress={() => onSelect(place)}
        disabled={!isVisible}
        accessibilityElementsHidden={!isVisible}
        importantForAccessibility={isVisible ? 'auto' : 'no-hide-descendants'}
        accessibilityLabel={`Sélectionner ${place.title}`}
        accessibilityRole="button"
        activeOpacity={0.8}
        testID={`native-place-marker-${place.id}`}
      >
        <View style={[styles.pin, isSelected && styles.pinSelected]}>
          <Text style={styles.emoji}>{emoji}</Text>
        </View>
        {showName ? (
          <Text
            style={[styles.name, isSelected && styles.nameSelected]}
            numberOfLines={1}
            testID={`native-place-marker-name-${place.id}`}
          >
            {place.title}
          </Text>
        ) : null}
      </AnimatedTouchable>
    </MapLibreMarker>
  );
};

/** Memoized: a reload that brings the same place must not redraw the pins already shown. */
export const NativePlaceMarker = React.memo(NativePlaceMarkerView);

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

const useStyles = makeStyles(({ colors }) => ({
  container: {
    alignItems: 'center',
    maxWidth: 120,
  },
  emoji: {
    fontSize: 14,
    ...typography.weight.regular,
  },
  name: {
    color: colors.white,
    fontSize: 10,
    ...typography.weight.semibold,
    marginTop: 2,
    textShadowColor: colors.black,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  nameSelected: {
    fontSize: typography.fontSizes.xs,
  },
  pin: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderRadius: NATIVE_PIN_SIZE / 2,
    borderWidth: 1.5,
    elevation: 4,
    height: NATIVE_PIN_SIZE,
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    width: NATIVE_PIN_SIZE,
  },
  pinSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.white,
    borderWidth: 2,
    transform: [{ scale: 1.25 }],
  },
}));
