import { getUserDisplayName, UserSearchResult } from '@/features/profil';
import { getFirstName } from '@/shared/utils/nameUtils';
import { TicketPerson } from '../types/creation';
import { joinNames } from './threadUtils';

const MAX_LISTED_NAMES = 4;
const NAMES_BEFORE_COUNT = 2;

/** Adds all these ids, or removes them when they all are already there. */
export const toggleAll = (current: ReadonlyArray<string>, ids: ReadonlyArray<string>): string[] => {
  const missing = ids.filter((id) => !current.includes(id));
  return missing.length > 0 ? [...current, ...missing] : current.filter((id) => !ids.includes(id));
};

/** A friend as drawn on the ticket. */
export const toTicketPerson = (friend: UserSearchResult): TicketPerson => ({
  id: friend.id,
  name: getUserDisplayName(friend),
  avatarUrl: friend.avatarUrl ?? null,
});

/** « Bob et Inès », or « Bob, Inès et 3 autres » when there are too many to list. */
export const summarizeFirstNames = (people: ReadonlyArray<TicketPerson>): string => {
  const names = people.map(({ name }) => getFirstName(name));
  if (names.length <= MAX_LISTED_NAMES) return joinNames(names);
  const shown = names.slice(0, NAMES_BEFORE_COUNT).join(', ');
  return `${shown} et ${names.length - NAMES_BEFORE_COUNT} autres`;
};

/** « Avec Bob et Inès », « Avec Bob et 2 autres ». */
export const withPeopleLabel = (people: ReadonlyArray<TicketPerson>): string => {
  const names = people.map(({ name }) => getFirstName(name));
  return `Avec ${names.length > 2 ? `${names[0]} et ${names.length - 1} autres` : joinNames(names)}`;
};

/** « Inviter Bob » for one friend, « Inviter 3 amis » for several. */
export const inviteActionLabel = (people: ReadonlyArray<TicketPerson>): string =>
  people.length === 1 ? `Inviter ${getFirstName(people[0].name)}` : `Inviter ${people.length} amis`;

/** What is announced once everything is saved, and sent when there is someone to invite. */
export const sentMessage = (
  people: ReadonlyArray<TicketPerson>,
): { title: string; text: string } =>
  people.length === 0
    ? { title: 'C’est créé !', text: 'Tu peux inviter des amis quand tu veux.' }
    : {
        title: 'C’est envoyé !',
        text: `${summarizeFirstNames(people)} ${people.length > 1 ? 'vont' : 'va'} choisir avec toi.`,
      };

/** Shown on the stub while the tickets are being sent. */
export const sendingLabel = (people: ReadonlyArray<TicketPerson>): string => {
  if (people.length === 0) return 'On prépare la sortie…';
  return people.length === 1 ? 'Le ticket part…' : 'On distribue les tickets…';
};
