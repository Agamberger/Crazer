import * as Location from 'expo-location';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** An older « last known position » is not used (ms). */
const LAST_KNOWN_MAX_AGE_MS = 2 * 60 * 1000;
/** Longest wait for a position (ms). */
const LOCATION_TIMEOUT_MS = 15_000;

/**
 * `maximumAge` and `timeout` are only read on the web (navigator.geolocation): without
 * `maximumAge: 0`, expo-location accepts there a cached position of any age, maybe taken elsewhere.
 */
const currentPositionOptions = (): Location.LocationOptions & {
  maximumAge: number;
  timeout: number;
} => ({
  accuracy: Location.Accuracy.Balanced,
  maximumAge: 0,
  timeout: LOCATION_TIMEOUT_MS,
});

const toCoordinates = ({ coords }: Location.LocationObject): Coordinates => ({
  latitude: coords.latitude,
  longitude: coords.longitude,
});

const lastKnownPosition = async (): Promise<Coordinates | null> => {
  try {
    const position = await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS });
    return position && toCoordinates(position);
  } catch {
    return null;
  }
};

/**
 * Finds where the user is, asking for the permission when needed.
 * @param onLocated called with the last known position, when it is recent, then with the exact one.
 * @returns the exact position, or `null` when the user does not share it.
 * @throws when the position cannot be read.
 */
export const locateUser = async (
  onLocated: (coordinates: Coordinates) => void,
): Promise<Coordinates | null> => {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  const lastKnown = await lastKnownPosition();
  if (lastKnown) onLocated(lastKnown);
  const current = toCoordinates(await Location.getCurrentPositionAsync(currentPositionOptions()));
  onLocated(current);
  return current;
};
