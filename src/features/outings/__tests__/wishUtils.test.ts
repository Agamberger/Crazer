import {
  addWish,
  isSameWish,
  MAX_WISH_LENGTH,
  removeWish,
  resolveTypedWish,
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
