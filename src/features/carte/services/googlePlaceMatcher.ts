import { registerUserScopedReset } from '@/shared/store/sessionReset';
import { PlaceItem } from '../types/carte';
import { GoogleLink, PlaceLinkRef } from '../types/googleLink';
import { osmElementKey, osmElementOfTilePlaceId } from '../utils/osmElement';
import { distanceM, isSameName } from '../utils/placeMerge';
import { getGooglePlaceDetails, GooglePlaceDetails, GooglePlacesError } from './googlePlaces';
import { requestTextSearchIds } from './googlePlaces/googlePlacesClient';
import { readGoogleLink, saveGoogleLink } from './googleLinkRepository';

/** A Google place is the same as ours when it lies within this distance (m). */
export const MATCH_MAX_DISTANCE_M = 100;
/** A stored `matched` link is checked again after this age (Google: refresh IDs after 12 months). */
export const MATCHED_LINK_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
/** A stored `no_match` is looked up again after this age. */
export const NO_MATCH_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** What the lookup needs to know about a place. */
export type GoogleLookupTarget = Pick<
  PlaceItem,
  'id' | 'title' | 'latitude' | 'longitude' | 'googlePlaceId'
>;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * How a place is referenced in `place_google_links`.
 *
 * @param place - place of the map
 * @returns its OSM element or Crazer id, or `null` for a place with neither (not stored)
 */
export function linkRefOf(place: Pick<PlaceItem, 'id'>): PlaceLinkRef | null {
  const element = osmElementOfTilePlaceId(place.id);
  if (element) return { source: 'osm', ref: osmElementKey(element) };
  return UUID_PATTERN.test(place.id) ? { source: 'crazer', ref: place.id } : null;
}

/**
 * Whether a Google place is the place we look up: same name and within 100 m.
 *
 * @param place - our place
 * @param google - details of the Google candidate
 * @returns `true` when they stand for the same place
 */
export function isSamePlaceAsGoogle(
  place: GoogleLookupTarget,
  google: GooglePlaceDetails,
): boolean {
  if (google.latitude === null || google.longitude === null) return false;
  const position = { latitude: google.latitude, longitude: google.longitude };
  return isSameName(place.title, google.name) && distanceM(place, position) <= MATCH_MAX_DISTANCE_M;
}

const isUsable = (link: GoogleLink, now: number): boolean => {
  const age = now - link.checkedAt.getTime();
  return age < (link.status === 'matched' ? MATCHED_LINK_MAX_AGE_MS : NO_MATCH_MAX_AGE_MS);
};

const readLink = async (ref: PlaceLinkRef | null): Promise<GoogleLink | null> => {
  if (!ref) return null;
  try {
    return await readGoogleLink(ref);
  } catch {
    return null;
  }
};

const rememberLink = (ref: PlaceLinkRef | null, googlePlaceId: string | null): void => {
  if (!ref) return;
  saveGoogleLink(ref, googlePlaceId).catch(() => undefined);
};

const resolvedIds = new Map<string, string | null>();
const inFlight = new Map<string, Promise<string | null>>();

/** Forgets the Google place IDs resolved during the session (logout, tests). */
export function clearGooglePlaceMatcherCache(): void {
  resolvedIds.clear();
  inFlight.clear();
}

registerUserScopedReset(clearGooglePlaceMatcherCache);

/**
 * Whether a Google place ID is the place: its details are loaded (the sheet needs them anyway,
 * and the session cache serves the second read) and compared by name and distance.
 *
 * @returns `false` when Google no longer knows the ID or it is another place
 * @throws GooglePlacesError when Google cannot be reached
 */
const isGooglePlaceTheSame = async (
  place: GoogleLookupTarget,
  googlePlaceId: string,
): Promise<boolean> => {
  try {
    return isSamePlaceAsGoogle(place, await getGooglePlaceDetails(googlePlaceId));
  } catch (error: unknown) {
    if (error instanceof GooglePlacesError && error.kind === 'not_found') return false;
    throw error;
  }
};

const lookUpGooglePlaceId = async (place: GoogleLookupTarget): Promise<string | null> => {
  const ref = linkRefOf(place);
  const stored = await readLink(ref);
  if (stored && isUsable(stored, Date.now())) {
    if (stored.status === 'no_match') return null;
    if (await isGooglePlaceTheSame(place, stored.googlePlaceId)) return stored.googlePlaceId;
  }

  const [candidateId] = await requestTextSearchIds(place.title, place.latitude, place.longitude);
  if (candidateId && (await isGooglePlaceTheSame(place, candidateId))) {
    rememberLink(ref, candidateId);
    return candidateId;
  }
  rememberLink(ref, null);
  return null;
};

/**
 * Google place ID of a place: the one it already has; the stored link; else a Google lookup by
 * name around its position (one candidate). A stored or found ID is only kept when its details
 * are the same place (same name, within 100 m): a wrong or dead stored link is looked up again.
 * The result is stored for everyone (place ID only) and remembered for the session; concurrent
 * calls for one place share one lookup.
 *
 * @param place - OSM or Crazer place
 * @returns the Google place ID, or `null` when Google does not know the place
 * @throws GooglePlacesError when Google cannot be reached (nothing is stored then)
 */
export function resolveGooglePlaceId(place: GoogleLookupTarget): Promise<string | null> {
  if (place.googlePlaceId) return Promise.resolve(place.googlePlaceId);
  const known = resolvedIds.get(place.id);
  if (known !== undefined) return Promise.resolve(known);
  const pending = inFlight.get(place.id);
  if (pending) return pending;

  const request = lookUpGooglePlaceId(place)
    .then((googlePlaceId) => {
      resolvedIds.set(place.id, googlePlaceId);
      return googlePlaceId;
    })
    .finally(() => inFlight.delete(place.id));
  inFlight.set(place.id, request);
  return request;
}
