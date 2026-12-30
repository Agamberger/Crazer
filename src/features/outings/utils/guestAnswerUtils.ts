import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { isKeptStep } from '@/shared/utils/outingUtils';
import { getFirstName } from '@/shared/utils/nameUtils';
import { TicketPerson } from '../types/creation';
import { DayKey, OutingMember } from '../types/scheduling';
import { summarizeFirstNames } from './inviteeUtils';
import { nameDay } from './proposalCalendarUtils';
import { joinNames } from './threadUtils';

const MAX_NAMED_DAYS = 2;

/**
 * The ticket is about who, when and what: once the outing has a programme, or has begun, its page
 * takes over.
 */
export const isAtTicketStage = (
  outing: Pick<OutingRow, 'id' | 'status'>,
  steps: ReadonlyArray<PlannedOutingRow>,
): boolean =>
  (outing.status === 'draft' || outing.status === 'planned') &&
  !steps.some((step) => step.outing_id === outing.id && isKeptStep(step));

/** A member as drawn on the ticket. */
export const memberToTicketPerson = (member: OutingMember): TicketPerson => ({
  id: member.userId,
  name: member.displayName,
  avatarUrl: member.avatarUrl,
});

/** « Alice et Inès viennent déjà ». */
export const comingLabel = (people: ReadonlyArray<TicketPerson>): string => {
  if (people.length === 0) return 'Voir les invités';
  return `${summarizeFirstNames(people)} ${people.length > 1 ? 'viennent' : 'vient'} déjà`;
};

/** « Alice t’invite ». */
export const invitedByLabel = (organizer: OutingMember | undefined): string =>
  organizer ? `${getFirstName(organizer.displayName)} t’invite` : 'Tu es invité·e';

/**
 * Main action of the ticket: « Je viens », completed with the chosen days.
 * @param chosen days the guest is free.
 * @param proposed every day proposed.
 */
export const comeActionLabel = (
  chosen: ReadonlyArray<DayKey>,
  proposed: ReadonlyArray<DayKey>,
): string => {
  if (chosen.length === 0) return 'Je viens';
  if (chosen.length <= MAX_NAMED_DAYS) {
    return `Je viens ${joinNames(chosen.map((day) => nameDay(day, proposed)))}`;
  }
  return chosen.length === proposed.length
    ? 'Je viens quand vous voulez'
    : `Je viens, ${chosen.length} jours possibles`;
};
