import { MomentVote } from '../types/groupTicket';
import { MemberAvailability, OutingMember } from '../types/scheduling';
import {
  findVote,
  hoursOfMoment,
  leadingVote,
  momentVotes,
  proposedVote,
  toggleMomentSlots,
} from '../utils/momentVoteUtils';

const FRIDAY = '2027-01-08';
const SATURDAY = '2027-01-09';
const NOW = new Date(2027, 0, 5, 12);

const member = (userId: string, status: OutingMember['status'] = 'accepted'): OutingMember => ({
  userId,
  displayName: userId,
  avatarUrl: null,
  status,
  isOrganizer: userId === 'alice',
});
const MEMBERS = [
  member('alice'),
  member('bob'),
  member('ines', 'maybe'),
  member('tom', 'declined'),
];

const slot = (userId: string, day: string, start: string, end: string): MemberAvailability => ({
  userId,
  day,
  start,
  end,
});

const summary = (votes: MomentVote[]) =>
  votes.map(({ day, moment, voters }) => [day, moment, voters.map(({ userId }) => userId)]);

describe('momentVotes', () => {
  it('counts the people of each moment, without those who are not coming', () => {
    const votes = momentVotes(
      [
        slot('bob', SATURDAY, '12:00', '18:00'),
        slot('alice', FRIDAY, '09:00', '12:00'),
        slot('alice', FRIDAY, '18:00', '23:00'),
        slot('bob', FRIDAY, '19:00', '22:00'),
        slot('tom', FRIDAY, '12:00', '18:00'),
      ],
      MEMBERS,
      NOW,
    );
    expect(summary(votes)).toEqual([
      [FRIDAY, 'morning', ['alice']],
      [FRIDAY, 'evening', ['alice', 'bob']],
      [SATURDAY, 'afternoon', ['bob']],
    ]);
  });

  it('keeps the hours everybody can within the moment', () => {
    const [vote] = momentVotes(
      [slot('alice', FRIDAY, '18:00', '23:00'), slot('bob', FRIDAY, '19:30', '22:00')],
      MEMBERS,
      NOW,
    );
    expect(vote.slot).toEqual({ start: '19:30', end: '22:00' });
  });

  it('keeps the whole moment when the hours never meet', () => {
    const [vote] = momentVotes(
      [slot('alice', FRIDAY, '18:00', '19:00'), slot('bob', FRIDAY, '21:00', '23:00')],
      MEMBERS,
      NOW,
    );
    expect(vote.slot).toEqual({ start: '18:00', end: '23:00' });
  });

  it('leaves out what is already over', () => {
    const votes = momentVotes(
      [
        slot('alice', '2027-01-04', '18:00', '23:00'),
        slot('alice', '2027-01-05', '09:00', '23:00'),
      ],
      MEMBERS,
      NOW,
    );
    expect(summary(votes)).toEqual([
      ['2027-01-05', 'afternoon', ['alice']],
      ['2027-01-05', 'evening', ['alice']],
    ]);
  });
});

describe('the moment ahead', () => {
  const vote = (day: string, moment: MomentVote['moment'], count: number): MomentVote => ({
    day,
    moment,
    voters: MEMBERS.slice(0, count),
    slot: { start: '18:00', end: '23:00' },
  });

  it('leads alone, with at least two people', () => {
    const best = vote(FRIDAY, 'evening', 2);
    expect(leadingVote([vote(FRIDAY, 'morning', 1), best])).toBe(best);
    expect(leadingVote([vote(FRIDAY, 'morning', 1)])).toBeNull();
    expect(
      leadingVote([vote(FRIDAY, 'morning', 1), best, vote(SATURDAY, 'evening', 2)]),
    ).toBeNull();
  });

  it('is proposed to the organizer; when level, the first day then its latest moment', () => {
    const votes = [
      vote(SATURDAY, 'evening', 1),
      vote(FRIDAY, 'morning', 1),
      vote(FRIDAY, 'evening', 1),
    ];
    expect(proposedVote(votes)).toBe(votes[2]);
    expect(proposedVote([...votes, vote(SATURDAY, 'morning', 2)])).toMatchObject({
      day: SATURDAY,
      moment: 'morning',
    });
    expect(proposedVote([])).toBeNull();
  });

  it('is found by its day and moment', () => {
    const votes = [vote(FRIDAY, 'evening', 1)];
    expect(findVote(votes, { day: FRIDAY, moment: 'evening' })).toBe(votes[0]);
    expect(findVote(votes, { day: FRIDAY, moment: 'morning' })).toBeUndefined();
    expect(findVote(votes, null)).toBeUndefined();
  });
});

describe('toggleMomentSlots', () => {
  const evening = { start: '18:00', end: '23:00' };
  const mine = {
    [FRIDAY]: [
      { start: '08:00', end: '10:30' },
      { start: '19:00', end: '22:00' },
    ],
  };

  it('takes one moment back and keeps the exact hours of the other', () => {
    expect(toggleMomentSlots(mine, { day: FRIDAY, moment: 'morning' }, [])).toEqual({
      [FRIDAY]: [{ start: '19:00', end: '22:00' }],
    });
  });

  it('adds a moment, on a new day too', () => {
    expect(toggleMomentSlots(mine, { day: SATURDAY, moment: 'evening' }, [evening])).toEqual({
      ...mine,
      [SATURDAY]: [evening],
    });
  });

  it('forgets a day without any moment left', () => {
    const slots = { [FRIDAY]: [evening] };
    expect(toggleMomentSlots(slots, { day: FRIDAY, moment: 'evening' }, [])).toEqual({});
  });
});

describe('hoursOfMoment', () => {
  it('takes the first hours of that moment, else the whole of it', () => {
    const organizer = [{ start: '16:00', end: '21:00' }];
    expect(hoursOfMoment('evening', [[], organizer])).toEqual([{ start: '18:00', end: '21:00' }]);
    expect(hoursOfMoment('morning', [[], organizer])).toEqual([{ start: '09:00', end: '12:00' }]);
  });
});
