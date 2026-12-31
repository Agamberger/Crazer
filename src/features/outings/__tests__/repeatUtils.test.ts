import { OutingPlace, ThreadStep } from '../types/thread';
import { parseRepeatParams, repeatedOuting, toRepeatParams } from '../utils/repeatUtils';

const VENUE = { isPublic: true, isMine: false };
const MY_ADDRESS = { isPublic: false, isMine: true };
const SOMEBODYS_ADDRESS = { isPublic: false, isMine: false };

const place = (id: string, sharing: Pick<OutingPlace, 'isPublic' | 'isMine'>): OutingPlace => ({
  id,
  name: id,
  address: null,
  category: null,
  googlePlaceId: null,
  latitude: null,
  longitude: null,
  ...sharing,
});

const step = (title: string, placeId: string | null, sharing = VENUE) =>
  ({
    kind: 'fixed',
    step: { title, place_id: placeId },
    place: placeId ? place(placeId, sharing) : null,
  }) as ThreadStep;

const split = (sharing: Pick<OutingPlace, 'isPublic' | 'isMine'>, ...titles: string[]) =>
  ({
    kind: 'split',
    step: { title: 'Resto', place_id: null },
    groups: titles.map((title) => ({
      option: { title, placeId: `place-${title}` },
      place: place(`place-${title}`, sharing),
    })),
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
    expect(repeatedOuting([], [split(VENUE, 'Pizza', 'Sushi')], 'me').wishes).toEqual([
      { title: 'Pizza', placeId: 'place-Pizza' },
      { title: 'Sushi', placeId: 'place-Sushi' },
    ]);
  });

  it('does not take the private address of somebody else to another group', () => {
    const steps = [
      step('Chez Tom', 'tom', SOMEBODYS_ADDRESS),
      split(SOMEBODYS_ADDRESS, 'Chez Zoé'),
    ];
    expect(repeatedOuting([], steps, 'me').wishes).toEqual([
      { title: 'Chez Tom', placeId: null },
      { title: 'Chez Zoé', placeId: null },
    ]);
  });

  it('keeps the address of the user', () => {
    expect(repeatedOuting([], [step('Chez moi', 'home', MY_ADDRESS)], 'me').wishes).toEqual([
      { title: 'Chez moi', placeId: 'home' },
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
