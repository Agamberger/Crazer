import {
  addWish,
  isSameWish,
  MAX_WISH_LENGTH,
  putWish,
  removeWish,
  resolveTypedWish,
  savedAddressWishes,
  searchWishes,
} from '../utils/wishUtils';

describe('wishUtils', () => {
  it('compares wishes without case, accents nor outer spaces', () => {
    expect(isSameWish(' cine ', 'Ciné')).toBe(true);
    expect(isSameWish('Bar', 'Bar à jeux')).toBe(false);
  });

  it('addWish trims, refuses empty wishes and duplicates, and limits the length', () => {
    const wishes = addWish([], { title: '  Karaoké ', placeId: null });
    expect(wishes).toEqual([{ title: 'Karaoké', placeId: null }]);
    expect(addWish(wishes, { title: 'karaoke', placeId: null })).toBe(wishes);
    expect(addWish(wishes, { title: '   ', placeId: null })).toBe(wishes);
    expect(addWish([], { title: 'a'.repeat(200), placeId: null })[0].title).toHaveLength(
      MAX_WISH_LENGTH,
    );
  });

  it('putWish gives its place to the wish of the same name, or adds it', () => {
    const wishes = [{ title: 'Chez Tom', placeId: null }];
    expect(putWish(wishes, { title: 'chez tom', placeId: 'a1' })).toEqual([
      { title: 'Chez Tom', placeId: 'a1' },
    ]);
    expect(putWish(wishes, { title: 'Chez Zoé', placeId: 'a2' })).toHaveLength(2);
  });

  it('savedAddressWishes never hides a general idea behind an address', () => {
    const saved = (id: string, name: string) => ({ id, name, address: '1 rue du Test' });
    expect(savedAddressWishes([saved('a1', 'Chez Tom'), saved('a2', 'resto')])).toEqual([
      { title: 'Chez Tom', placeId: 'a1' },
    ]);
  });

  it('resolveTypedWish reads a typed text: known wish, new one, or only a search', () => {
    expect(resolveTypedWish([], 'cine')).toBe('Ciné');
    expect(resolveTypedWish([], ' Karaoké ')).toBe('Karaoké');
    expect(resolveTypedWish([], 'Port')).toBeNull();
    expect(resolveTypedWish([], '  ')).toBeNull();
  });

  it('searchWishes tells the places of the map from the ideas', () => {
    const offered = [
      { title: 'Burger Gourmet', placeId: 'p1' },
      { title: 'Bowling', placeId: null },
    ];
    expect(searchWishes(offered, 'b').slice(0, 3)).toEqual([
      { title: 'Burger Gourmet', isPlace: true },
      { title: 'Bowling', isPlace: false },
      { title: 'Bar', isPlace: false },
    ]);
  });

  it('removeWish', () => {
    expect(removeWish([{ title: 'Bar', placeId: null }], 'bar')).toEqual([]);
  });
});
