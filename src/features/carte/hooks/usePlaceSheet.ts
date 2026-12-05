import { useCallback, useState } from 'react';
import { PlaceItem } from '../types/carte';

export interface PlaceSheetState {
  /** Whether the full-screen sheet of the selected place is shown over its peek card. */
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

/**
 * State of the full-screen place sheet. A selected place first shows its peek card over the
 * map; the sheet opens on demand (swipe up, « Voir la fiche ») and closes when the selection
 * changes.
 *
 * @param selectedPlace - place selected on the map, or `null`
 * @returns the sheet state
 */
export function usePlaceSheet(selectedPlace: PlaceItem | null): PlaceSheetState {
  const selectedId = selectedPlace?.id ?? null;
  const [openPlaceId, setOpenPlaceId] = useState<string | null>(null);
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(selectedId);

  if (lastSelectedId !== selectedId) {
    setLastSelectedId(selectedId);
    setOpenPlaceId(null);
  }

  const open = useCallback(() => setOpenPlaceId(selectedId), [selectedId]);
  const close = useCallback(() => setOpenPlaceId(null), []);

  return { isOpen: selectedId !== null && openPlaceId === selectedId, open, close };
}
