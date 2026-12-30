import { ActivityResult } from '../types/activities';
import { DayRecap, OutingMember } from '../types/scheduling';
import {
  answeredMembers,
  groupAction,
  groupActionLabel,
  GroupSituation,
  involvedMembers,
  keepDayLabel,
  keepWishesLabel,
  keptMoment,
  leadingIds,
  proposedDay,
  proposedWishIds,
  wishVoters,
} from '../utils/groupTicketUtils';

const member = (userId: string, status: OutingMember['status']): OutingMember => ({
  userId,
  displayName: `${userId} Dupont`,
  avatarUrl: null,
  status,
  isOrganizer: userId === 'Alice',
});

const MEMBERS = [
  member('Alice', 'accepted'),
  member('Bob', 'maybe'),
  member('Ines', 'invited'),
  member('Tom', 'declined'),
];

const RECAP: DayRecap = {
  day: '2027-01-08',
  availableMembers: [MEMBERS[0]],
  commonSlots: [{ start: '18:00', end: '23:00' }],
  commonSlot: { start: '18:00', end: '23:00' },
};

const situation = (changes: Partial<GroupSituation>): GroupSituation => ({
  tab: 'when',
  isOrganizer: false,
  hasDate: false,
  recaps: [RECAP],
  hasMyDay: false,
  wishCount: 2,
  hasMyWish: false,
  day: RECAP.day,
  keptTitles: ['Bar'],
  isPicking: false,
  ...changes,
});

describe('members of the group', () => {
  it('who said no does not count in the choices, but did answer', () => {
    expect(involvedMembers(MEMBERS).map(({ userId }) => userId)).toEqual(['Alice', 'Bob', 'Ines']);
    expect(answeredMembers(MEMBERS).map(({ userId }) => userId)).toEqual(['Alice', 'Bob', 'Tom']);
  });

  it('leaves out the vote of someone who is not coming any more', () => {
    const activity = {
      id: 'a1',
      outingId: 'o1',
      title: 'Bar',
      note: null,
      proposedBy: 'Alice',
      place: null,
      createdAt: '',
    };
    const wish = {
      activity,
      acceptedUserIds: ['Tom', 'Bob'],
      maybeUserIds: [],
      score: 4,
      myVote: null,
    };
    expect(wishVoters(wish, MEMBERS).map(({ userId }) => userId)).toEqual(['Bob']);
  });
});

describe('leadingIds', () => {
  const votes = (...counts: number[]) => counts.map((count, i) => ({ id: `c${i}`, count }));

  it.each([
    ['the most wanted', votes(3, 1), ['c0']],
    ['several when they are level', votes(3, 1, 3), ['c0', 'c2']],
    ['nothing with a single vote', votes(1, 0), []],
    ['nothing when everything is level', votes(2, 2), []],
    ['the only choice', votes(2), ['c0']],
    ['nothing without a choice', votes(), []],
  ])('%s', (_name, input, expected) => {
    expect(leadingIds(input)).toEqual(expected);
  });
});

describe('groupAction of a member', () => {
  it.each<[string, Partial<GroupSituation>, ReturnType<typeof groupAction>]>([
    ['days first', { tab: 'who' }, { kind: 'open', tab: 'when' }],
    ['all the days at once', {}, { kind: 'takeAllDays' }],
    ['then the wishes', { hasMyDay: true }, { kind: 'open', tab: 'wishes' }],
    ['no day to give once it is chosen', { hasDate: true }, { kind: 'open', tab: 'wishes' }],
    ['all the wishes', { tab: 'wishes', hasMyDay: true }, { kind: 'wantAllWishes' }],
    ['then waits', { hasMyDay: true, hasMyWish: true }, { kind: 'wait' }],
    ['nothing to choose from', { recaps: [], wishCount: 0 }, { kind: 'wait' }],
  ])('%s', (_name, changes, expected) => {
    expect(groupAction(situation(changes))).toEqual(expected);
  });
});

describe('groupAction of the organizer', () => {
  it.each<[string, Partial<GroupSituation>, ReturnType<typeof groupAction>]>([
    ['from the guests to the days', { tab: 'who' }, { kind: 'open', tab: 'when' }],
    ['chooses the day', {}, { kind: 'decideDay', day: RECAP.day }],
    ['no common slot to choose', { day: null }, { kind: 'proposeDays' }],
    ['the date is chosen', { hasDate: true }, { kind: 'open', tab: 'wishes' }],
    ['chooses the wishes', { tab: 'wishes' }, { kind: 'decideWishes', titles: ['Bar'] }],
    ['no winner among the wishes', { tab: 'wishes', keptTitles: [] }, { kind: 'pickWishes' }],
    [
      'nothing picked yet',
      { tab: 'wishes', keptTitles: [], isPicking: true },
      { kind: 'waitForPick', tab: 'wishes' },
    ],
    ['a day being picked', { isPicking: true }, { kind: 'waitForPick', tab: 'when' }],
    [
      'wishes being picked',
      { tab: 'wishes', isPicking: true },
      { kind: 'waitForPick', tab: 'wishes' },
    ],
    ['no wish yet', { tab: 'wishes', wishCount: 0 }, { kind: 'addWish' }],
  ])('%s', (_name, changes, expected) => {
    expect(groupAction(situation({ isOrganizer: true, ...changes }))).toEqual(expected);
  });
});

describe('groupActionLabel', () => {
  it('names who decides', () => {
    expect(groupActionLabel({ kind: 'wait' }, false, MEMBERS[0])).toBe('C’est noté, Alice décide');
  });

  it.each([
    [['Resto', 'Bar'], 'On garde Resto et Bar ?'],
    [['Resto', 'Pique-nique', 'Concert'], 'On garde ces 3 envies ?'],
    [['Bowling de la gare du nord'], 'On garde cette envie ?'],
  ])('keeps %j', (titles, expected) => {
    expect(groupActionLabel({ kind: 'decideWishes', titles }, true, undefined)).toBe(expected);
  });

  it('names what is kept on the button under the choices', () => {
    expect(keepDayLabel('2027-01-08', ['2027-01-08'])).toBe('Garder vendredi');
    expect(keepDayLabel(null, [])).toBe('Coche un jour');
    expect(keepWishesLabel(['Resto', 'Bar'])).toBe('Garder Resto et Bar');
    expect(keepWishesLabel([])).toBe('Coche une envie');
  });

  it('names the moment too, when the group could also meet at another one', () => {
    const recaps = [
      { ...RECAP, commonSlots: [{ start: '09:00', end: '12:00' }, ...RECAP.commonSlots] },
    ];
    expect(keptMoment([RECAP], RECAP.day)).toBeUndefined();
    const action = groupAction(situation({ isOrganizer: true, recaps }));
    expect(groupActionLabel(action, true, undefined, [RECAP.day])).toBe('On dit vendredi soir ?');
    expect(keepDayLabel(RECAP.day, [RECAP.day], keptMoment(recaps, RECAP.day))).toBe(
      'Garder vendredi soir',
    );
  });

  it('names the day, with its number when two of them share it', () => {
    const action = { kind: 'decideDay', day: '2027-01-08' } as const;
    const label = (days: string[]) => groupActionLabel(action, true, undefined, days);
    expect(label(['2027-01-08', '2027-01-09'])).toBe('On dit vendredi ?');
    expect(label(['2027-01-08', '2027-01-15'])).toBe('On dit ven. 8 ?');
  });
});

describe('what is proposed to the organizer', () => {
  const day = (key: string, people: OutingMember[], hasSlot = true): DayRecap => ({
    day: key,
    availableMembers: people,
    commonSlots: hasSlot ? [{ start: '18:00', end: '23:00' }] : [],
    commonSlot: hasSlot ? { start: '18:00', end: '23:00' } : null,
  });
  const [alice, bob, ines, tom] = MEMBERS;

  it('the day with the most people, the first one when level', () => {
    expect(proposedDay([day('d2', [alice, bob]), day('d1', [alice, ines])])).toBe('d1');
    expect(proposedDay([day('d1', [alice]), day('d2', [alice, bob])])).toBe('d2');
  });

  it('never a day without a common slot, nor one for people who said no', () => {
    expect(proposedDay([day('d1', [alice, bob], false), day('d2', [alice])])).toBe('d2');
    expect(proposedDay([day('d1', [tom])])).toBeNull();
  });

  const wish = (id: string, acceptedUserIds: string[]): ActivityResult => ({
    activity: {
      id,
      outingId: 'o1',
      title: id,
      note: null,
      proposedBy: 'Alice',
      place: null,
      createdAt: id,
    },
    acceptedUserIds,
    maybeUserIds: [],
    score: 0,
    myVote: null,
  });

  it('the most wanted wishes, in the order they were proposed', () => {
    const wishes = [wish('b', ['Alice', 'Bob']), wish('a', ['Bob', 'Ines']), wish('c', ['Bob'])];
    expect(proposedWishIds(wishes, MEMBERS)).toEqual(['a', 'b']);
  });

  it('no wish without a vote, nor when too many are level', () => {
    expect(proposedWishIds([wish('a', [])], MEMBERS)).toEqual([]);
    const level = ['a', 'b', 'c', 'd'].map((id) => wish(id, ['Alice']));
    expect(proposedWishIds(level, MEMBERS)).toEqual([]);
  });
});
