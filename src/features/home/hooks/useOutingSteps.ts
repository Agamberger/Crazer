import { useEffect, useState } from 'react';
import { outingService } from '@/features/outings/services/outingService';
import { PlannedOutingRow } from '@/shared/types';

const NO_STEPS: PlannedOutingRow[] = [];

/**
 * Steps of an outing, loaded when the id changes (`[]` while loading, on error or without id).
 * Kept local on purpose: the outings store only holds the steps of the outing being edited.
 */
export const useOutingSteps = (outingId: string | null): PlannedOutingRow[] => {
  const [loaded, setLoaded] = useState<{ outingId: string; steps: PlannedOutingRow[] } | null>(
    null,
  );

  useEffect(() => {
    if (!outingId) return undefined;
    let cancelled = false;
    outingService
      .fetchPlannedOutings(outingId)
      .then((steps) => {
        if (!cancelled) setLoaded({ outingId, steps });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ outingId, steps: NO_STEPS });
      });
    return () => {
      cancelled = true;
    };
  }, [outingId]);

  return loaded && loaded.outingId === outingId ? loaded.steps : NO_STEPS;
};
