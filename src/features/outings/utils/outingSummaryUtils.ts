import {
  OUTING_STATUS_CONFIG,
  OutingRow,
  ParticipantStatus,
  PlannedOutingRow,
} from '@/shared/types';
import { isActiveOuting, isKeptStep, isLongPast } from '@/shared/utils/outingUtils';
import { TicketPerson } from '../types/creation';
import { OutingSummary } from '../types/outingSummary';
import { DayKey } from '../types/scheduling';
import { withPeopleLabel } from './inviteeUtils';
import { isSameWish } from './wishUtils';

/** An outing with what its summary is made from. */
export interface OutingDetailsRow {
  outing_days: ReadonlyArray<{ day: DayKey }>;
  outing_participants: ReadonlyArray<{ user_id: string; status: ParticipantStatus }>;
  planned_outings: ReadonlyArray<
    Pick<PlannedOutingRow, 'title' | 'question_title' | 'scheduled_for' | 'status' | 'started_at'>
  >;
  outing_activities: ReadonlyArray<{ title: string; created_at: string }>;
}

const byTime = (a: string, b: string): number => new Date(a).getTime() - new Date(b).getTime();

/** What an outing is about, each theme once. */
const themesOf = ({ planned_outings, outing_activities }: OutingDetailsRow): string[] => {
  const steps = planned_outings
    .filter(isKeptStep)
    .sort((a, b) => byTime(a.scheduled_for, b.scheduled_for))
    .map(({ title, question_title }) => question_title ?? title);
  const wishes = [...outing_activities]
    .sort((a, b) => byTime(a.created_at, b.created_at))
    .map(({ title }) => title);
  return (steps.length > 0 ? steps : wishes).filter(
    (theme, index, themes) => themes.findIndex((other) => isSameWish(other, theme)) === index,
  );
};

/**
 * Sums an outing up for a list.
 * @param findPerson gives the person behind an id.
 * @param userId left out of the people who come.
 */
export const summarizeOuting = (
  row: OutingDetailsRow,
  findPerson: (userId: string) => TicketPerson,
  userId: string,
): OutingSummary => ({
  themes: themesOf(row),
  proposedDays: row.outing_days.map(({ day }) => day).sort(),
  coming: row.outing_participants
    .filter(({ user_id, status }) => user_id !== userId && ['accepted', 'maybe'].includes(status))
    .map(({ user_id }) => findPerson(user_id)),
  waitingCount: row.outing_participants.filter(({ status }) => status === 'invited').length,
});

/** Finished, called off, or never closed although its day is over. */
export const isOutingOver = (
  outing: Pick<OutingRow, 'status' | 'start_date' | 'lasts_until'>,
  now: Date,
): boolean => !isActiveOuting(outing) || isLongPast(outing, now);

/** What the day alone does not say about an outing, `null` when there is nothing to add. */
export const outingTag = (
  outing: Pick<OutingRow, 'status' | 'start_date' | 'lasts_until'>,
  now: Date,
): string | null => {
  if (!isActiveOuting(outing)) return OUTING_STATUS_CONFIG[outing.status].label;
  if (isLongPast(outing, now)) return 'Passée';
  return outing.status === 'ongoing' ? OUTING_STATUS_CONFIG.ongoing.label : null;
};

/**
 * « Avec Bob · 1 en attente ».
 * @param isOver nobody is waited for any more.
 * @returns `null` when there is nothing left to say.
 */
export const companyLabel = (
  { coming, waitingCount }: Pick<OutingSummary, 'coming' | 'waitingCount'>,
  isOver = false,
): string | null => {
  if (isOver) return coming.length > 0 ? withPeopleLabel(coming) : null;
  if (coming.length === 0) {
    if (waitingCount === 0) return 'Juste toi pour l’instant';
    return waitingCount === 1 ? '1 réponse attendue' : `${waitingCount} réponses attendues`;
  }
  const company = withPeopleLabel(coming);
  return waitingCount > 0 ? `${company} · ${waitingCount} en attente` : company;
};
