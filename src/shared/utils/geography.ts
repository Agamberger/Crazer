/** A WGS84 position. */
export interface GeoPoint {
  latitude: number;
  longitude: number;
}

const EWKB_SRID_FLAG = 0x20000000;
const EWKB_POINT_TYPE = 1;
const HEX_PATTERN = /^(?:[0-9a-fA-F]{2})+$/;

/**
 * Position of a PostGIS `geography(Point)` column as PostgREST returns it: a hex-encoded
 * (E)WKB string such as `0101000020E6100000…`.
 *
 * @param hex - hex EWKB of a point (any other value gives `null`)
 * @returns the position, or `null` when the value is not a valid point
 */
export function parseEwkbPoint(hex: unknown): GeoPoint | null {
  if (typeof hex !== 'string' || !HEX_PATTERN.test(hex)) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  if (bytes.length < 5) return null;
  const view = new DataView(bytes.buffer);
  const littleEndian = bytes[0] === 1;
  if (!littleEndian && bytes[0] !== 0) return null;

  const type = view.getUint32(1, littleEndian);
  if ((type & 0xff) !== EWKB_POINT_TYPE) return null;
  const coordinatesAt = (type & EWKB_SRID_FLAG) !== 0 ? 9 : 5;
  if (bytes.length < coordinatesAt + 16) return null;

  const longitude = view.getFloat64(coordinatesAt, littleEndian);
  const latitude = view.getFloat64(coordinatesAt + 8, littleEndian);
  const isValid =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;
  return isValid ? { latitude, longitude } : null;
}
