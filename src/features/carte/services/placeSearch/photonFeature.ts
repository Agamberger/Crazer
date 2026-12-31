import { PlaceSearchError } from './placeSearchProvider';

export type JsonRecord = Record<string, unknown>;

export const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const readString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;

export const readCoordinates = (
  geometry: unknown,
): { latitude: number; longitude: number } | null => {
  if (!isRecord(geometry) || !Array.isArray(geometry.coordinates)) return null;
  const [longitude, latitude] = geometry.coordinates;
  if (typeof longitude !== 'number' || typeof latitude !== 'number') return null;
  const isValid =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;
  return isValid ? { latitude, longitude } : null;
};

export const joinParts = (parts: readonly (string | undefined)[]): string | undefined => {
  const text = parts.filter(Boolean).join(', ');
  return text.length > 0 ? text : undefined;
};

/** « 10 Rue de Rivoli, 75004 Paris », as far as it is known. */
export const addressOf = (properties: JsonRecord): string | undefined => {
  const street = joinParts([
    [readString(properties.housenumber), readString(properties.street)].filter(Boolean).join(' ') ||
      undefined,
  ]);
  const locality = [readString(properties.postcode), readString(properties.city)]
    .filter(Boolean)
    .join(' ');
  return joinParts([street, locality || undefined]);
};

/**
 * Features of a Photon GeoJSON answer.
 *
 * @param body - JSON body of the answer
 * @throws PlaceSearchError when the body is not a GeoJSON feature collection
 */
export const readFeatures = (body: unknown): unknown[] => {
  if (!isRecord(body) || !Array.isArray(body.features)) {
    throw new PlaceSearchError('Photon answer is not a feature collection');
  }
  return body.features;
};
