import { useEffect, useState } from 'react';
import { getPlaceSearchProvider } from '@/features/carte/services/placeSearch';
import { useMapStore } from '@/features/carte/store/useMapStore';
import { AddressHit } from '@/features/carte/types/placeSearch';

const SEARCH_DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 4;

type SearchStatus = 'idle' | 'searching' | 'done' | 'failed';

export interface UseAddressSearchResult {
  addresses: AddressHit[];
  status: SearchStatus;
}

const IDLE: UseAddressSearchResult = { addresses: [], status: 'idle' };

/**
 * Street addresses matching a text, those close to the centre of the map first.
 * @param query text typed; nothing is looked up while it is too short.
 */
export const useAddressSearch = (query: string): UseAddressSearchResult => {
  const [result, setResult] = useState<UseAddressSearchResult>(IDLE);
  const text = query.trim();

  useEffect(() => {
    if (text.length < MIN_QUERY_LENGTH) {
      setResult(IDLE);
      return undefined;
    }
    setResult({ addresses: [], status: 'searching' });
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let next: UseAddressSearchResult;
      try {
        const bias = useMapStore.getState().centerRegion;
        const addresses = await getPlaceSearchProvider().searchAddresses(
          text,
          bias,
          controller.signal,
        );
        next = { addresses, status: 'done' };
      } catch {
        next = { addresses: [], status: 'failed' };
      }
      if (!controller.signal.aborted) setResult(next);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [text]);

  return result;
};
