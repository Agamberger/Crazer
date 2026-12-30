import { ActivityResult } from '../types/activities';
import { MomentChoice } from '../types/groupTicket';
import { DayRecap, OutingMember } from '../types/scheduling';
import {
  answeredMembers,
  groupAction,
  groupActionLabel,
  GroupSituation,
  involvedMembers,
  keepMomentLabel,
  keepWishesLabel,
  keptMoment,
  leadingIds,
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

const FRIDAY_EVENING: MomentChoice = { day: '2027-01-08', moment: 'evening' };

const situation = (changes: Partial<GroupSituation>): GroupSituation => ({
  tab: 'when',
  isOrganizer: false,
  hasDate: false,
  hasDays: true,
  hasMyDay: false,
  wishCount: 2,
  hasMyWish: false,
  choice: FRIDAY_EVENING,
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
    ['nothing to choose from', { hasDays: false, wishCount: 0 }, { kind: 'wait' }],
  ])('%s', (_name, changes, expected) => {
    expect(groupAction(situation(changes))).toEqual(expected);
  });
});

describe('groupAction of the organizer', () => {
  it.each<[string, Partial<GroupSituation>, ReturnType<typeof groupAction>]>([
    ['from the guests to the days', { tab: 'who' }, { kind: 'open', tab: 'when' }],
    ['chooses the moment', {}, { kind: 'decideDay', choice: FRIDAY_EVENING }],
    ['no vote to choose from', { choice: null }, { kind: 'proposeDays' }],
    ['the date is chosen', { hasDate: true }, { kind: 'open', tab: 'wishes' }],
    ['chooses the wishes', { tab: 'wishes' }, { kind: 'decideWishes', titles: ['Bar'] }],
    ['no winner among the wishes', { tab: 'wishes', keptTitles: [] }, { kind: 'pickWishes' }],
    [
      'nothing picked yet',
      { tab: 'wishes', keptTitles: [], isPicking: true },
      { kind: 'waitForPick', tab: 'wishes' },
    ],
    ['a moment being picked', { isPicking: true }, { kind: 'waitForPick', tab: 'when' }],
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
    expect(keepMomentLabel(FRIDAY_EVENING, ['2027-01-08'])).toBe('Garder vendredi soir');
    expect(keepMomentLabel(null, [])).toBe('Choisis un moment');
    expect(keepWishesLabel(['Resto', 'Bar'])).toBe('Garder Resto et Bar');
    expect(keepWishesLabel([])).toBe('Coche une envie');
  });

  it('names the moment of a day when the group could also meet at another one', () => {
    const commonSlots = [{ start: '09:00', end: '12:00' }, ...RECAP.commonSlots];
    expect(keptMoment([RECAP], RECAP.day)).toBeUndefined();
    expect(keptMoment([{ ...RECAP, commonSlots }], RECAP.day)).toBe('soir');
  });

  it('names the day, with its number when two of them share it', () => {
    const action = { kind: 'decideDay', choice: FRIDAY_EVENING } as const;
    const label = (days: string[]) => groupActionLabel(action, true, undefined, days);
    expect(label(['2027-01-08', '2027-01-09'])).toBe('On dit vendredi soir ?');
    expect(label(['2027-01-08', '2027-01-15'])).toBe('On dit ven. 8 soir ?');
  });
});

describe('what is proposed to the organizer', () => {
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
