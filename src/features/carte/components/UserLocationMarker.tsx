import React from 'react';
import { View } from 'react-native';
import { makeStyles, withAlpha } from '@/shared/theme';
import { MapLibreMarker } from '../utils/mapLibreModule';

export interface UserLocationMarkerProps {
  location: { latitude: number; longitude: number };
}

/** Dot showing the user's position on the native MapLibre map (second accent of the theme). */
export const UserLocationMarker: React.FC<UserLocationMarkerProps> = ({ location }) => {
  const styles = useStyles();
  return (
    <MapLibreMarker
      id="user-location-marker"
      lngLat={[location.longitude, location.latitude]}
      coordinate={[location.longitude, location.latitude]}
    >
      <View
        style={styles.userMarkerContainer}
        accessibilityLabel="Votre position"
        accessibilityRole="image"
      >
        <View style={styles.userMarkerDot} />
      </View>
    </MapLibreMarker>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  userMarkerContainer: {
    alignItems: 'center',
    backgroundColor: withAlpha(colors.secondary, 0.3),
    borderRadius: 14,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  userMarkerDot: {
    backgroundColor: colors.secondary,
    borderColor: colors.white,
    borderRadius: 6,
    borderWidth: 2,
    elevation: 3,
    height: 12,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    width: 12,
  },
}));
