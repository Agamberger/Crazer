import { TimeRange } from '@/shared/components';
import { MomentChoice, MomentVote } from '../types/groupTicket';
import { DaySlots, MemberAvailability, OutingMember } from '../types/scheduling';
import { memberSlotsByDay } from './availabilityUtils';
import { involvedMembers, leadingIds } from './groupTicketUtils';
import { clipToMoment, DAY_MOMENTS, isMomentPast, momentRange, withoutMoment } from './momentUtils';
import { intersectSlots, longestSlot, mergeSlots } from './slotUtils';

/** Identifies a moment of a day. */
export const choiceId = ({ day, moment }: MomentChoice): string => `${day}-${moment}`;

/** Same moment of the same day. */
export const isSameChoice = (a: MomentChoice | null, b: MomentChoice | null): boolean =>
  a !== null && b !== null && choiceId(a) === choiceId(b);

/** The vote of a moment, `undefined` when nobody can. */
export const findVote = (
  votes: ReadonlyArray<MomentVote>,
  choice: MomentChoice | null,
): MomentVote | undefined => votes.find((vote) => isSameChoice(vote, choice));

/**
 * Moments somebody can, in the order of the calendar, without the ones already over.
 * @param availabilities slots of every member of the outing.
 * @param members the ones who said no are not counted.
 */
export const momentVotes = (
  availabilities: ReadonlyArray<MemberAvailability>,
  members: ReadonlyArray<OutingMember>,
  now: Date,
): MomentVote[] => {
  const people = involvedMembers(members).map((member) => ({
    member,
    slots: memberSlotsByDay(availabilities, member.userId),
  }));
  const days = [...new Set(availabilities.map(({ day }) => day))].sort();
  return days.flatMap((day) =>
    DAY_MOMENTS.filter(({ value }) => !isMomentPast(day, value, now)).flatMap(
      ({ value: moment, range }): MomentVote[] => {
        const free = people
          .map(({ member, slots }) => ({ member, hours: clipToMoment(slots[day] ?? [], moment) }))
          .filter(({ hours }) => hours.length > 0);
        if (free.length === 0) return [];
        const common = longestSlot(intersectSlots(free.map(({ hours }) => hours)));
        return [{ day, moment, voters: free.map(({ member }) => member), slot: common ?? range }];
      },
    ),
  );
};

/** The only moment in the lead: at least two people, and ahead of all the others. */
export const leadingVote = (votes: ReadonlyArray<MomentVote>): MomentVote | null => {
  const leaders = leadingIds(
    votes.map((vote) => ({ id: choiceId(vote), count: vote.voters.length })),
  );
  return leaders.length === 1
    ? (votes.find((vote) => choiceId(vote) === leaders[0]) ?? null)
    : null;
};

const momentRank = ({ moment }: MomentChoice): number =>
  DAY_MOMENTS.findIndex(({ value }) => value === moment);

/** Moment with the most people; when level, the first day, then its latest moment. */
export const proposedVote = (votes: ReadonlyArray<MomentVote>): MomentVote | null =>
  [...votes].sort(
    (a, b) =>
      b.voters.length - a.voters.length ||
      a.day.localeCompare(b.day) ||
      momentRank(b) - momentRank(a),
  )[0] ?? null;

/**
 * My slots with this moment added, or taken back when I already could. The exact hours of the
 * other moments are kept.
 * @param offered hours taken when it is added.
 */
export const toggleMomentSlots = (
  mine: DaySlots,
  { day, moment }: MomentChoice,
  offered: ReadonlyArray<TimeRange>,
): DaySlots => {
  const slots = mine[day] ?? [];
  const changed =
    clipToMoment(slots, moment).length > 0
      ? withoutMoment(slots, moment)
      : mergeSlots([...slots, ...offered]);
  const others = Object.entries(mine).filter(([other]) => other !== day);
  return Object.fromEntries(changed.length > 0 ? [...others, [day, changed]] : others);
};

/** First of these hours that go through the moment, limited to it; else the whole moment. */
export const hoursOfMoment = (
  moment: MomentChoice['moment'],
  candidates: ReadonlyArray<ReadonlyArray<TimeRange>>,
): TimeRange[] =>
  candidates.map((slots) => clipToMoment(slots, moment)).find((slots) => slots.length > 0) ?? [
    momentRange(moment),
  ];
