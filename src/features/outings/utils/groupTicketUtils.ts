import { getFirstName } from '@/shared/utils/nameUtils';
import { ActivityResult } from '../types/activities';
import { GroupAction, GroupTab } from '../types/groupTicket';
import { DayKey, DayRecap, OutingMember } from '../types/scheduling';
import { formatMoments, momentsOfRange } from './momentUtils';
import { nameDay } from './proposalCalendarUtils';
import { joinNames } from './threadUtils';

const MAX_PROPOSED_WISHES = 3;
/** Longest names that fit on the stub, on a small phone. */
const MAX_KEPT_NAMES_LENGTH = 22;

/** Members a choice is counted against: everybody but the ones who said no. */
export const involvedMembers = (members: ReadonlyArray<OutingMember>): OutingMember[] =>
  members.filter(({ status }) => status !== 'declined');

/** Members who gave an answer, whatever it is (the organizer comes). */
export const answeredMembers = (members: ReadonlyArray<OutingMember>): OutingMember[] =>
  members.filter(({ status }) => status !== 'invited');

/** People who want a wish, without the ones who are not coming any more. */
export const wishVoters = (
  { acceptedUserIds }: ActivityResult,
  members: ReadonlyArray<OutingMember>,
): OutingMember[] =>
  involvedMembers(members).filter(({ userId }) => acceptedUserIds.includes(userId));

/** Number of different people in several groups. */
export const countPeople = (groups: ReadonlyArray<ReadonlyArray<OutingMember>>): number =>
  new Set(groups.flat().map(({ userId }) => userId)).size;

/** Share of the group, between 0 and 1. */
export const shareOf = (count: number, total: number): number =>
  total === 0 ? 0 : Math.min(1, count / total);

/**
 * Ids of the choices in the lead: at least two people, and not everything level.
 * @param votes number of people per choice.
 */
export const leadingIds = (votes: ReadonlyArray<{ id: string; count: number }>): string[] => {
  const most = Math.max(0, ...votes.map(({ count }) => count));
  const leaders = votes.filter(({ count }) => count === most);
  if (most < 2 || (leaders.length === votes.length && votes.length > 1)) return [];
  return leaders.map(({ id }) => id);
};

/** Day with the most people among those with a common slot, the first one when level. */
export const proposedDay = (recaps: ReadonlyArray<DayRecap>): DayKey | null => {
  const countOf = (recap: DayRecap) => involvedMembers(recap.availableMembers).length;
  const [best] = recaps
    .filter((recap) => recap.commonSlot !== null && countOf(recap) > 0)
    .sort((a, b) => countOf(b) - countOf(a) || a.day.localeCompare(b.day));
  return best?.day ?? null;
};

/**
 * Most wanted wishes, in the order they were proposed.
 * @returns nothing when too many are level: there is no winner to propose.
 */
export const proposedWishIds = (
  wishes: ReadonlyArray<ActivityResult>,
  members: ReadonlyArray<OutingMember>,
): string[] => {
  const counts = wishes.map((wish) => wishVoters(wish, members).length);
  const most = Math.max(0, ...counts);
  const best = wishes.filter((_wish, index) => most > 0 && counts[index] === most);
  if (best.length > MAX_PROPOSED_WISHES) return [];
  return best
    .map(({ activity }) => activity)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(({ id }) => id);
};

/** Titles of wishes, in the order of `ids`. */
export const titlesOf = (
  wishes: ReadonlyArray<ActivityResult>,
  ids: ReadonlyArray<string>,
): string[] =>
  ids.flatMap((id) =>
    wishes.filter(({ activity }) => activity.id === id).map(({ activity }) => activity.title),
  );

/** « Resto et Bar », or their number when the names would not fit. */
const keptNames = (titles: ReadonlyArray<string>): string => {
  const names = joinNames([...titles]);
  return names.length <= MAX_KEPT_NAMES_LENGTH
    ? names
    : titles.length > 1
      ? `ces ${titles.length} envies`
      : 'cette envie';
};

/** « Garder Resto et Bar », on the button under the wishes. */
export const keepWishesLabel = (titles: ReadonlyArray<string>): string =>
  titles.length > 0 ? `Garder ${keptNames(titles)}` : 'Coche une envie';

/** « soir », when the group could also meet at another time of that day. */
export const keptMoment = (
  recaps: ReadonlyArray<DayRecap>,
  day: DayKey | null,
): string | undefined => {
  const recap = recaps.find((candidate) => candidate.day === day);
  return recap?.commonSlot && recap.commonSlots.length > 1
    ? formatMoments(momentsOfRange(recap.commonSlot)).toLowerCase()
    : undefined;
};

/** « samedi », « samedi soir » when the moment has to be told. */
const nameDayAndMoment = (
  day: DayKey,
  proposedDays: ReadonlyArray<DayKey>,
  moment: string | undefined,
): string => [nameDay(day, proposedDays), moment].filter(Boolean).join(' ');

/** « Garder samedi », on the button under the days. */
export const keepDayLabel = (
  day: DayKey | null,
  proposedDays: ReadonlyArray<DayKey>,
  moment?: string,
): string => (day ? `Garder ${nameDayAndMoment(day, proposedDays, moment)}` : 'Coche un jour');

export interface GroupSituation {
  tab: GroupTab;
  isOrganizer: boolean;
  hasDate: boolean;
  recaps: ReadonlyArray<DayRecap>;
  hasMyDay: boolean;
  wishCount: number;
  hasMyWish: boolean;
  /** What the organizer is about to keep. */
  day: DayKey | null;
  keptTitles: ReadonlyArray<string>;
  isPicking: boolean;
}

const organizerAction = (situation: GroupSituation): GroupAction => {
  const { tab, hasDate, recaps, day, wishCount, keptTitles, isPicking } = situation;
  if (tab === 'who') return { kind: 'open', tab: hasDate ? 'wishes' : 'when' };
  if (tab === 'when') {
    if (hasDate) return { kind: 'open', tab: 'wishes' };
    if (isPicking && recaps.length > 0) return { kind: 'waitForPick', tab };
    return day
      ? { kind: 'decideDay', day, moment: keptMoment(recaps, day) }
      : { kind: 'proposeDays' };
  }
  if (wishCount === 0) return { kind: 'addWish' };
  if (isPicking) return { kind: 'waitForPick', tab };
  if (keptTitles.length > 0) return { kind: 'decideWishes', titles: keptTitles };
  return { kind: 'pickWishes' };
};

const memberAction = (situation: GroupSituation): GroupAction => {
  const { tab, hasDate, recaps, hasMyDay, wishCount, hasMyWish } = situation;
  if (!hasDate && recaps.length > 0 && !hasMyDay) {
    return tab === 'when' ? { kind: 'takeAllDays' } : { kind: 'open', tab: 'when' };
  }
  if (wishCount > 0 && !hasMyWish) {
    return tab === 'wishes' ? { kind: 'wantAllWishes' } : { kind: 'open', tab: 'wishes' };
  }
  return { kind: 'wait' };
};

/** What the stub offers: a member says what suits them, the organizer moves the outing forward. */
export const groupAction = (situation: GroupSituation): GroupAction =>
  situation.isOrganizer ? organizerAction(situation) : memberAction(situation);

/** Text of the stub. */
export const groupActionLabel = (
  action: GroupAction,
  isOrganizer: boolean,
  organizer: OutingMember | undefined,
  proposedDays: ReadonlyArray<DayKey> = [],
): string => {
  switch (action.kind) {
    case 'open':
      if (action.tab === 'who') return 'Voir qui vient';
      if (action.tab === 'when') return isOrganizer ? 'Voir les jours' : 'Dire quand je peux';
      return isOrganizer ? 'Voir les envies' : 'Dire ce qui me tente';
    case 'takeAllDays':
      return 'Je peux tous les jours';
    case 'wantAllWishes':
      return 'Tout me tente';
    case 'proposeDays':
      return 'Proposer des jours';
    case 'decideDay':
      return `On dit ${nameDayAndMoment(action.day, proposedDays, action.moment)} ?`;
    case 'addWish':
      return 'Ajouter une envie';
    case 'pickWishes':
      return 'Choisir ce qu’on fait';
    case 'decideWishes':
      return `On garde ${keptNames(action.titles)} ?`;
    case 'waitForPick':
      return action.tab === 'when' ? 'Choix du jour en cours' : 'Choix des envies en cours';
    case 'wait':
      return organizer ? `C’est noté, ${getFirstName(organizer.displayName)} décide` : 'C’est noté';
  }
};
