import { PlaceItem } from '../types/carte';

/**
 * Whether two places hold the same data. Places are built by the same mappers, so their fields
 * come in the same order and a serialized comparison is enough, including nested values.
 */
const isSamePlace = (a: PlaceItem, b: PlaceItem): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * Keeps what is already on the map when a reload brings the same places: a place read again is
 * a new object, which would redraw every pin for nothing.
 *
 * @param current - places shown now
 * @param next - places just loaded
 * @returns `current` itself when `next` is the same list; otherwise `next`, where each place
 * unchanged since `current` is replaced by its existing object
 */
export function reusePlaces(current: PlaceItem[], next: PlaceItem[]): PlaceItem[] {
  const currentById = new Map(current.map((place) => [place.id, place]));
  const reused = next.map((place) => {
    const existing = currentById.get(place.id);
    return existing && isSamePlace(existing, place) ? existing : place;
  });
  const isUnchanged =
    reused.length === current.length && reused.every((place, index) => place === current[index]);
  return isUnchanged ? current : reused;
}
