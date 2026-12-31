import { leadingId, movesBetween, rankChoices } from '../utils/rankingUtils';

const choices = (counts: Record<string, number>) =>
  Object.entries(counts).map(([id, count]) => ({ id, count }));

describe('leadingId', () => {
  it.each([
    ['alone ahead', { a: 1, b: 3 }, 'b'],
    ['a single choice wanted by two people', { a: 2 }, 'a'],
    ['one person is not enough', { a: 1, b: 0 }, null],
    ['two level at the top', { a: 2, b: 2, c: 1 }, null],
    ['nothing', {}, null],
  ])('%s', (_name, counts, expected) => {
    expect(leadingId(choices(counts))).toBe(expected);
  });
});

describe('rankChoices', () => {
  it('shares the rank of the choices that are level, in the order they were given', () => {
    const ranked = rankChoices(choices({ a: 1, b: 2, c: 4, d: 2, e: 0 }));
    expect(ranked.map(({ id, rank }) => [id, rank])).toEqual([
      ['c', 1],
      ['b', 2],
      ['d', 2],
      ['a', 4],
      ['e', null],
    ]);
    expect(ranked.filter(({ isLeading }) => isLeading).map(({ id }) => id)).toEqual(['c']);
  });
});

describe('movesBetween', () => {
  it('tells which way each choice went, not the new ones nor the others', () => {
    const before = rankChoices(choices({ a: 3, b: 2, c: 1 }));
    const after = rankChoices(choices({ a: 3, b: 2, c: 4, d: 0 }));
    expect(movesBetween(before, after)).toEqual({ c: 'up', a: 'down', b: 'down' });
    expect(movesBetween(after, after)).toEqual({});
  });
});
