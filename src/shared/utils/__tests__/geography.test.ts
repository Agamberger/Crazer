import { parseEwkbPoint } from '../geography';

describe('parseEwkbPoint', () => {
  it('reads the position of the hex EWKB PostgREST returns (SRID 4326, little endian)', () => {
    const point = parseEwkbPoint('0101000020E610000068226C787AA50240C8073D9B556F4840');
    expect(point?.longitude).toBeCloseTo(2.3308, 3);
    expect(point?.latitude).toBeCloseTo(48.8698, 3);
  });

  it('reads a point without SRID', () => {
    const point = parseEwkbPoint('010100000068226C787AA50240C8073D9B556F4840');
    expect(point?.longitude).toBeCloseTo(2.3308, 3);
    expect(point?.latitude).toBeCloseTo(48.8698, 3);
  });

  it('reads a big endian point', () => {
    // POINT(1 2), big endian, no SRID
    expect(parseEwkbPoint('00000000013FF00000000000004000000000000000')).toEqual({
      longitude: 1,
      latitude: 2,
    });
  });

  it('returns null for a missing, malformed or non-point value', () => {
    expect(parseEwkbPoint(null)).toBeNull();
    expect(parseEwkbPoint(undefined)).toBeNull();
    expect(parseEwkbPoint('')).toBeNull();
    expect(parseEwkbPoint('POINT(1 2)')).toBeNull();
    expect(parseEwkbPoint('0101000020E6100000')).toBeNull();
    expect(parseEwkbPoint('0102000020E610000068226C787AA50240C8073D9B556F4840')).toBeNull();
    expect(parseEwkbPoint('0201000020E610000068226C787AA50240C8073D9B556F4840')).toBeNull();
  });

  it('refuses coordinates out of range', () => {
    // POINT(500 2), little endian
    expect(parseEwkbPoint('0101000000000000000040FF40000000000000004000')).toBeNull();
  });
});
