import { registerUserScopedReset } from '@/shared/store/sessionReset';
import { requestPlace } from './googlePlacesClient';
import { GooglePlacesError } from './googlePlacesError';
import { GooglePlaceDetails, GooglePlaceSummary, GooglePlaceTier } from './googlePlacesTypes';
import { createQuotaGuard } from './quotaGuard';
import { createSessionMemoryCache } from './sessionMemoryCache';

const PLACE_CACHE_MAX_ENTRIES = 300;
const PLACE_CACHE_TTL_MS = 60 * 60 * 1000;

/** A cached answer: the place, or the fact that Google no longer knows it. */
type CachedPlace = GooglePlaceSummary | GooglePlaceDetails | 'not_found';

const placeCache = createSessionMemoryCache<CachedPlace>(
  PLACE_CACHE_MAX_ENTRIES,
  PLACE_CACHE_TTL_MS,
);
const inFlight = new Map<string, Promise<GooglePlaceSummary | GooglePlaceDetails>>();
const quotaGuard = createQuotaGuard();

const inFlightKey = (placeId: string, tier: GooglePlaceTier): string => `${tier}:${placeId}`;

/** Cached value that satisfies the tier: full details also serve a summary request. */
const readCached = (
  placeId: string,
  tier: GooglePlaceTier,
): GooglePlaceSummary | GooglePlaceDetails | undefined => {
  const cached = placeCache.get(placeId);
  if (cached === 'not_found') throw new GooglePlacesError('not_found', placeId);
  if (!cached) return undefined;
  return tier === 'summary' || cached.tier === 'details' ? cached : undefined;
};

const fetchAndCache = async (
  placeId: string,
  tier: GooglePlaceTier,
): Promise<GooglePlaceSummary | GooglePlaceDetails> => {
  quotaGuard.assertAvailable();
  try {
    const place = await requestPlace(placeId, tier);
    placeCache.set(placeId, place);
    return place;
  } catch (error: unknown) {
    if (error instanceof GooglePlacesError) {
      if (error.kind === 'quota_exceeded') quotaGuard.reportQuotaExceeded();
      if (error.kind === 'not_found') placeCache.set(placeId, 'not_found');
    }
    throw error;
  }
};

function loadPlace(placeId: string, tier: 'summary'): Promise<GooglePlaceSummary>;
function loadPlace(placeId: string, tier: 'details'): Promise<GooglePlaceDetails>;
async function loadPlace(
  placeId: string,
  tier: GooglePlaceTier,
): Promise<GooglePlaceSummary | GooglePlaceDetails> {
  const cached = readCached(placeId, tier);
  if (cached) return cached;

  const pending =
    inFlight.get(inFlightKey(placeId, 'details')) ??
    (tier === 'summary' ? inFlight.get(inFlightKey(placeId, 'summary')) : undefined);
  if (pending) return pending;

  const key = inFlightKey(placeId, tier);
  const request = fetchAndCache(placeId, tier).finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}

/**
 * Light data of a Google place (lists, pins), from the session cache when possible.
 *
 * @param placeId - Google place ID
 * @returns the summary of the place
 * @throws GooglePlacesError on any failure
 */
export function getGooglePlaceSummary(placeId: string): Promise<GooglePlaceSummary> {
  return loadPlace(placeId, 'summary');
}

/**
 * Full data of a Google place (place card), from the session cache when possible.
 *
 * @param placeId - Google place ID
 * @returns the details of the place
 * @throws GooglePlacesError on any failure
 */
export function getGooglePlaceDetails(placeId: string): Promise<GooglePlaceDetails> {
  return loadPlace(placeId, 'details');
}

/** Empties the session caches and the quota pause (logout, tests). */
export function clearGooglePlacesCache(): void {
  placeCache.clear();
  inFlight.clear();
  quotaGuard.reset();
}

registerUserScopedReset(clearGooglePlacesCache);
