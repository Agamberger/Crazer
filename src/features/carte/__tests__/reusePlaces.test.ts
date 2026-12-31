import { PlaceItem } from '../types/carte';
import { reusePlaces } from '../utils/reusePlaces';

const place = (id: string, overrides: Partial<PlaceItem> = {}): PlaceItem => ({
  id,
  title: `Lieu ${id}`,
  category: 'resto',
  latitude: 48.85,
  longitude: 2.35,
  address: 'Paris',
  rating: 4,
  reviewsCount: 3,
  ...overrides,
});

describe('reusePlaces', () => {
  it('returns the current list itself when the new places are the same, whatever their objects', () => {
    const current = [place('a', { images: ['x.jpg'] }), place('b')];
    const next = [place('a', { images: ['x.jpg'] }), place('b')];

    expect(reusePlaces(current, next)).toBe(current);
  });

  it('keeps the objects of the places that did not change, and takes the new ones', () => {
    const current = [place('a'), place('b')];
    const changed = place('b', { title: 'Autre nom' });
    const added = place('c');

    const result = reusePlaces(current, [place('a'), changed, added]);

    expect(result).not.toBe(current);
    expect(result[0]).toBe(current[0]);
    expect(result[1]).toBe(changed);
    expect(result[2]).toBe(added);
  });

  it('sees a different order or a different length as a change', () => {
    const current = [place('a'), place('b')];

    expect(reusePlaces(current, [place('b'), place('a')])).not.toBe(current);
    expect(reusePlaces(current, [place('a')])).not.toBe(current);
    expect(reusePlaces([], [])).toEqual([]);
  });

  it('sees a change inside a nested value (OSM details, opening hours)', () => {
    const current = [place('a', { openingHours: ['Lu 9h-18h'] })];

    expect(reusePlaces(current, [place('a', { openingHours: ['Lu 9h-19h'] })])).not.toBe(current);
  });
});
