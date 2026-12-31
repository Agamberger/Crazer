import { useEffect, useState } from 'react';
import { placeInfoService, PlaceInfoTarget } from '../services/placeInfoService';
import { PlaceItem } from '../types/carte';

export type PlaceInfo =
  { status: 'loading' } | { status: 'ready'; place: PlaceItem } | { status: 'unavailable' };

const LOADING: PlaceInfo = { status: 'loading' };

/**
 * Loads a place for its sheet: shown as soon as it is read, then completed with its
 * OpenStreetMap details when they arrive.
 * @param target the place; it may be a new object on each render, only another id is read again.
 */
export const usePlaceInfo = (target: PlaceInfoTarget): PlaceInfo => {
  const { id } = target;
  const [opened, setOpened] = useState(target);
  const [info, setInfo] = useState<PlaceInfo>(LOADING);
  if (opened.id !== id) {
    setOpened(target);
    setInfo(LOADING);
  }

  useEffect(() => {
    let isCurrent = true;
    const show = (next: PlaceInfo) => {
      if (isCurrent) setInfo(next);
    };
    const load = async () => {
      try {
        const place = await placeInfoService.load(opened);
        if (!place) return show({ status: 'unavailable' });
        show({ status: 'ready', place });
        show({ status: 'ready', place: await placeInfoService.complete(place) });
      } catch {
        show({ status: 'unavailable' });
      }
    };
    void load();
    return () => {
      isCurrent = false;
    };
  }, [opened]);

  return info;
};
