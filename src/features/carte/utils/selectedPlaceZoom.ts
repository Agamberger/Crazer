/** Zoom the map flies to when a place is selected: street level, its pin and name readable. */
export const SELECTED_PLACE_MIN_ZOOM = 17;

/**
 * Zoom of the map once a place is selected: close to the place, but never further out than
 * the map already is (selecting a pin up close must not zoom out).
 *
 * @param currentZoom - zoom of the map when the place is selected, `null` when not known yet
 * @returns the zoom to fly to
 */
export function selectedPlaceZoom(currentZoom: number | null): number {
  return Math.max(SELECTED_PLACE_MIN_ZOOM, currentZoom ?? 0);
}
