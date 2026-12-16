import { errorKindFromResponse, GooglePlacesError } from './googlePlacesError';
import { parsePlaceResponse, parseTextSearchIds, readErrorStatus } from './googlePlacesParsers';
import { GooglePlaceDetails, GooglePlaceSummary, GooglePlaceTier } from './googlePlacesTypes';

export const GOOGLE_PLACES_API_URL = 'https://places.googleapis.com/v1';

/**
 * Fields requested per tier. Billing follows the most expensive field:
 * summary = Place Details Pro (`displayName`, `googleMapsUri`),
 * details = Place Details Enterprise (rating, hours, phone, website).
 */
export const PLACE_FIELD_MASKS: Record<GooglePlaceTier, readonly string[]> = {
  summary: ['id', 'displayName', 'formattedAddress', 'location', 'types', 'googleMapsUri'],
  details: [
    'id',
    'displayName',
    'formattedAddress',
    'location',
    'types',
    'googleMapsUri',
    'rating',
    'userRatingCount',
    'priceLevel',
    'regularOpeningHours',
    'currentOpeningHours',
    'nationalPhoneNumber',
    'websiteUri',
    'photos',
  ],
};

const LANGUAGE_CODE = 'fr';
export const PHOTO_MAX_WIDTH_PX = 800;

/** Public Google Places key of the app (empty when not configured). */
export function getGooglePlacesApiKey(): string {
  return process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY ?? '';
}

const requireApiKey = (): string => {
  const key = getGooglePlacesApiKey();
  if (!key) throw new GooglePlacesError('missing_key', 'EXPO_PUBLIC_GOOGLE_PLACES_API_KEY');
  return key;
};

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

const sendRequest = async (url: string, init: RequestInit): Promise<unknown> => {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error: unknown) {
    throw new GooglePlacesError('network', error instanceof Error ? error.message : undefined);
  }
  const body = await readJson(response);
  if (!response.ok) {
    const status = readErrorStatus(body);
    throw new GooglePlacesError(
      errorKindFromResponse(response.status, status),
      `HTTP ${response.status}${status ? ` ${status}` : ''}`,
    );
  }
  if (body === undefined) throw new GooglePlacesError('invalid_response', 'body is not JSON');
  return body;
};

/** Radius around a place in which Google is asked for the same place (m). */
export const TEXT_SEARCH_RADIUS_M = 150;
const TEXT_SEARCH_MAX_RESULTS = 1;

/**
 * Text Search (New) of a place by name around its position, asking for place IDs only
 * (`places.id`, the free « IDs Only » SKU).
 *
 * @param name - name of the place
 * @param latitude - latitude of the place
 * @param longitude - longitude of the place
 * @returns the place ID of the best match (empty when Google found nothing)
 * @throws GooglePlacesError on any failure
 */
export async function requestTextSearchIds(
  name: string,
  latitude: number,
  longitude: number,
): Promise<string[]> {
  if (!name.trim()) throw new GooglePlacesError('invalid_request', 'empty name');
  const key = requireApiKey();
  const body = await sendRequest(`${GOOGLE_PLACES_API_URL}/places:searchText`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'places.id',
    },
    body: JSON.stringify({
      textQuery: name,
      languageCode: LANGUAGE_CODE,
      maxResultCount: TEXT_SEARCH_MAX_RESULTS,
      locationBias: {
        circle: { center: { latitude, longitude }, radius: TEXT_SEARCH_RADIUS_M },
      },
    }),
  });
  return parseTextSearchIds(body);
}

/**
 * Place Details (New) for one place ID, with the field mask of the tier.
 *
 * @param placeId - Google place ID
 * @param tier - `summary` (lists) or `details` (place card)
 * @returns the summary or the details of the place
 * @throws GooglePlacesError on any failure (`not_found` when the ID no longer exists)
 */
export async function requestPlace(placeId: string, tier: 'summary'): Promise<GooglePlaceSummary>;
export async function requestPlace(placeId: string, tier: 'details'): Promise<GooglePlaceDetails>;
export async function requestPlace(
  placeId: string,
  tier: GooglePlaceTier,
): Promise<GooglePlaceSummary | GooglePlaceDetails>;
export async function requestPlace(
  placeId: string,
  tier: GooglePlaceTier,
): Promise<GooglePlaceSummary | GooglePlaceDetails> {
  if (!placeId.trim()) throw new GooglePlacesError('invalid_request', 'empty place id');
  const key = requireApiKey();
  const params = new URLSearchParams({ languageCode: LANGUAGE_CODE });
  const body = await sendRequest(
    `${GOOGLE_PLACES_API_URL}/places/${encodeURIComponent(placeId)}?${params.toString()}`,
    {
      method: 'GET',
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': PLACE_FIELD_MASKS[tier].join(',') },
    },
  );
  return parsePlaceResponse(body, tier);
}

/**
 * Display URL of a Google photo (Place Photos SKU, billed when the image loads).
 * Built on display only: it carries the key and must never be stored.
 *
 * @param photoName - resource name of the photo (`places/…/photos/…`)
 * @param maxWidthPx - maximum width of the image
 * @returns the URL, or `null` when no key is configured
 */
export function buildPlacePhotoUrl(
  photoName: string,
  maxWidthPx: number = PHOTO_MAX_WIDTH_PX,
): string | null {
  const key = getGooglePlacesApiKey();
  if (!key || !photoName) return null;
  const params = new URLSearchParams({ maxWidthPx: String(maxWidthPx), key });
  return `${GOOGLE_PLACES_API_URL}/${photoName}/media?${params.toString()}`;
}
