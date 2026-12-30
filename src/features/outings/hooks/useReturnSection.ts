import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { HubSection } from '../types/hub';

/**
 * Brings back the panel that led to another screen (map, planning), once that screen is closed.
 *
 * @param reopen - opens a panel of the outing
 * @returns to call with the panel being left, just before opening the other screen
 */
export const useReturnSection = (
  reopen: (section: HubSection) => void,
): ((section: HubSection) => void) => {
  const leftFrom = useRef<HubSection | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!leftFrom.current) return;
      reopen(leftFrom.current);
      leftFrom.current = null;
    }, [reopen]),
  );

  return useCallback((section) => {
    leftFrom.current = section;
  }, []);
};
