import { getFirstName } from '@/shared/utils/nameUtils';
import { ActivityResult } from '../types/activities';
import { GroupAction, GroupTab, MomentChoice } from '../types/groupTicket';
import { DayKey, DayRecap, OutingMember } from '../types/scheduling';
import { formatMoments, momentsOfRange } from './momentUtils';
import { nameChoice } from './proposalCalendarUtils';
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

/** « Garder samedi soir », on the button under the calendar. */
export const keepMomentLabel = (
  choice: MomentChoice | null,
  proposedDays: ReadonlyArray<DayKey>,
): string => (choice ? `Garder ${nameChoice(choice, proposedDays)}` : 'Choisis un moment');

export interface GroupSituation {
  tab: GroupTab;
  isOrganizer: boolean;
  hasDate: boolean;
  /** The group has at least one day still to come to choose from. */
  hasDays: boolean;
  hasMyDay: boolean;
  wishCount: number;
  hasMyWish: boolean;
  /** What is about to be kept for everybody. */
  choice: MomentChoice | null;
  keptTitles: ReadonlyArray<string>;
  isPicking: boolean;
}

const organizerAction = (situation: GroupSituation): GroupAction => {
  const { tab, hasDate, hasDays, choice, wishCount, keptTitles, isPicking } = situation;
  if (tab === 'who') return { kind: 'open', tab: hasDate ? 'wishes' : 'when' };
  if (tab === 'when') {
    if (hasDate) return { kind: 'open', tab: 'wishes' };
    if (isPicking && hasDays) return { kind: 'waitForPick', tab };
    return choice ? { kind: 'decideDay', choice } : { kind: 'proposeDays' };
  }
  if (wishCount === 0) return { kind: 'addWish' };
  if (isPicking) return { kind: 'waitForPick', tab };
  if (keptTitles.length > 0) return { kind: 'decideWishes', titles: keptTitles };
  return { kind: 'pickWishes' };
};

const memberAction = (situation: GroupSituation): GroupAction => {
  const { tab, hasDate, hasDays, hasMyDay, wishCount, hasMyWish, isPicking } = situation;
  if (isPicking && tab !== 'who') return { kind: 'waitForPick', tab };
  if (!hasDate && hasDays && !hasMyDay) {
    return tab === 'when' ? { kind: 'takeAllDays' } : { kind: 'open', tab: 'when' };
  }
  if (wishCount > 0 && !hasMyWish) {
    return tab === 'wishes' ? { kind: 'wantAllWishes' } : { kind: 'open', tab: 'wishes' };
  }
  return { kind: 'wait' };
};

/**
 * What the stub offers: a member says what suits them, the organizer moves the outing forward. A
 * member who may decide too does it from the part itself, not in one tap right after their vote.
 */
export const groupAction = (situation: GroupSituation): GroupAction =>
  situation.isOrganizer ? organizerAction(situation) : memberAction(situation);

/**
 * Text of the stub.
 * @param decider who decides, when the user cannot.
 */
export const groupActionLabel = (
  action: GroupAction,
  isOrganizer: boolean,
  decider: OutingMember | undefined,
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
      return `On dit ${nameChoice(action.choice, proposedDays)} ?`;
    case 'addWish':
      return 'Ajouter une envie';
    case 'pickWishes':
      return 'Choisir ce qu’on fait';
    case 'decideWishes':
      return `On garde ${keptNames(action.titles)} ?`;
    case 'waitForPick':
      return action.tab === 'when' ? 'Choix du moment en cours' : 'Choix des envies en cours';
    case 'wait':
      return decider ? `C’est noté, ${getFirstName(decider.displayName)} décide` : 'C’est noté';
  }
};
