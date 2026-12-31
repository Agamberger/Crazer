import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { isKeptStep } from '@/shared/utils/outingUtils';
import { getFirstName } from '@/shared/utils/nameUtils';
import { TicketPerson } from '../types/creation';
import { DayKey, OutingInvitation, OutingMember, OutingScheduling } from '../types/scheduling';
import { formatOutingDate } from './hubSummaryUtils';
import { summarizeFirstNames } from './inviteeUtils';
import { upcomingDays } from './momentUtils';
import { capitalize, formatShortDay, nameDay } from './proposalCalendarUtils';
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

/** An invitation, as its guest sees it. */
export interface InvitationView {
  /** Without the days already over. */
  scheduling: OutingScheduling;
  organizer: TicketPerson | undefined;
  /** Who sent it: the organizer, or a guest who may invite. */
  invitedBy: TicketPerson | undefined;
  /** Who already said yes. */
  coming: TicketPerson[];
  hasDeclined: boolean;
}

export const invitationFor = (
  scheduling: OutingScheduling,
  userId: string,
  now: Date,
): InvitationView => {
  const { members } = scheduling;
  const organizer = members.find(({ isOrganizer }) => isOrganizer);
  const me = members.find((member) => member.userId === userId);
  const inviter = members.find((member) => member.userId === me?.invitedBy) ?? organizer;
  return {
    scheduling: { ...scheduling, days: upcomingDays(scheduling.days, now) },
    organizer: organizer && memberToTicketPerson(organizer),
    invitedBy: inviter && memberToTicketPerson(inviter),
    coming: members
      .filter((member) => member.status === 'accepted' && member.userId !== userId)
      .map(memberToTicketPerson),
    hasDeclined: me?.status === 'declined',
  };
};

/** « Alice et Inès viennent déjà ». */
export const comingLabel = (people: ReadonlyArray<TicketPerson>): string => {
  if (people.length === 0) return 'Voir les invités';
  return `${summarizeFirstNames(people)} ${people.length > 1 ? 'viennent' : 'vient'} déjà`;
};

/** « Alice t’invite ». */
export const invitedByLabel = (name: string | undefined): string =>
  name ? `${getFirstName(name)} t’invite` : 'Tu es invité·e';

/**
 * When an invitation is for: the date once chosen, else « Ven. 8 ou sam. 9 ».
 * @param now the proposed days already over are left out.
 */
export const invitationWhenLabel = (
  { outing, proposedDays }: Pick<OutingInvitation, 'outing' | 'proposedDays'>,
  now: Date,
): string => {
  if (outing.start_date) return capitalize(formatOutingDate(outing.start_date, now));
  const [first, second, ...others] = upcomingDays(proposedDays, now);
  if (!first) return 'On décidera ensemble';
  if (!second) return formatShortDay(first);
  if (others.length > 0) return `${others.length + 2} jours au choix`;
  return `${formatShortDay(first)} ou ${formatShortDay(second).toLowerCase()}`;
};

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
