import { SELECTED_PLACE_MIN_ZOOM, selectedPlaceZoom } from '../utils/selectedPlaceZoom';

describe('selectedPlaceZoom', () => {
  it('zooms in to the place when the map is far out', () => {
    expect(selectedPlaceZoom(12)).toBe(SELECTED_PLACE_MIN_ZOOM);
  });

  it('zooms in to the place when the current zoom is unknown', () => {
    expect(selectedPlaceZoom(null)).toBe(SELECTED_PLACE_MIN_ZOOM);
  });

  it('never zooms out when the map is already closer', () => {
    expect(selectedPlaceZoom(18.5)).toBe(18.5);
  });

  it('is close enough for a street-level view', () => {
    expect(SELECTED_PLACE_MIN_ZOOM).toBeGreaterThanOrEqual(17);
  });
});
