import { ThreadStep } from '../types/thread';
import { parseRepeatParams, repeatedOuting, toRepeatParams } from '../utils/repeatUtils';

const step = (title: string, placeId: string | null) =>
  ({ kind: 'fixed', step: { title, place_id: placeId } }) as ThreadStep;

const split = (...titles: string[]) =>
  ({
    kind: 'split',
    step: { title: 'Resto', place_id: null },
    groups: titles.map((title) => ({ option: { title, placeId: `place-${title}` } })),
  }) as unknown as ThreadStep;

describe('repeatedOuting', () => {
  it('keeps the activities once each, with their place, in the order they were done', () => {
    const steps = [step('Balade', null), step('Ramen Ya', 'p1'), step('balade', null)];
    expect(repeatedOuting([], steps, 'me').wishes).toEqual([
      { title: 'Balade', placeId: null },
      { title: 'Ramen Ya', placeId: 'p1' },
    ]);
  });

  it('keeps the place of each group when they split', () => {
    expect(repeatedOuting([], [split('Pizza', 'Sushi')], 'me').wishes).toEqual([
      { title: 'Pizza', placeId: 'place-Pizza' },
      { title: 'Sushi', placeId: 'place-Sushi' },
    ]);
  });
});

describe('parseRepeatParams', () => {
  it('reads back what was written, whatever the name of the place', () => {
    const repeated = {
      friendIds: ['bob', 'ines'],
      wishes: [{ title: 'Chez « L’Ami », 100% & co', placeId: 'p1' }],
    };
    expect(parseRepeatParams(toRepeatParams(repeated))).toEqual(repeated);
  });

  it('is empty for an ordinary creation', () => {
    expect(parseRepeatParams({})).toBeNull();
  });

  it.each(['not json', '{"title":"Bar"}', '[null, 3, {"title":4}, {"title":" "}]'])(
    'leaves out malformed wishes: %s',
    (wishes) => {
      expect(parseRepeatParams({ friendIds: 'bob', wishes })).toEqual({
        friendIds: ['bob'],
        wishes: [],
      });
    },
  );
});
