import { AddressHit } from '../../types/placeSearch';
import {
  addressOf,
  isRecord,
  joinParts,
  readCoordinates,
  readFeatures,
  readString,
} from './photonFeature';

/** « 12 », « 12 bis »: too short to be a postcode. */
const HOUSE_NUMBER = /^\s*(\d{1,4}(?:\s?(?:bis|ter|quater))?)\b/i;

const addressHitOf = (feature: unknown, typedNumber: string | undefined): AddressHit | null => {
  if (!isRecord(feature) || !isRecord(feature.properties)) return null;
  const { properties } = feature;
  const position = readCoordinates(feature.geometry);
  if (!position) return null;

  if (properties.type === 'house') {
    if (!readString(properties.housenumber) || !readString(properties.street)) return null;
    const address = addressOf(properties);
    return address ? { address, ...position } : null;
  }
  const street = readString(properties.name);
  if (properties.type !== 'street' || !street) return null;
  // The map does not know every house: the street is offered with the number typed.
  const address = joinParts([
    [typedNumber, street].filter(Boolean).join(' '),
    addressOf({ postcode: properties.postcode, city: properties.city }),
  ]);
  return address ? { address, ...position } : null;
};

/**
 * Narrows a Photon GeoJSON answer to street addresses, each one once.
 *
 * @param body - JSON body of the answer
 * @param query - text typed: its house number completes a street whose houses are not known
 * @returns the addresses, in Photon's order
 * @throws PlaceSearchError when the body is not a GeoJSON feature collection
 */
export function parsePhotonAddresses(body: unknown, query: string): AddressHit[] {
  const typedNumber = HOUSE_NUMBER.exec(query)?.[1];
  const hits = new Map<string, AddressHit>();
  for (const feature of readFeatures(body)) {
    const hit = addressHitOf(feature, typedNumber);
    if (hit && !hits.has(hit.address)) hits.set(hit.address, hit);
  }
  return [...hits.values()];
}
