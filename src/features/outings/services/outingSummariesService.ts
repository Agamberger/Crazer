import { supabase } from '@/shared/lib/supabase';
import { OutingSummary } from '../types/outingSummary';
import { summarizeOuting } from '../utils/outingSummaryUtils';
import { fetchPeople } from './profileService';

const SUMMARY_COLUMNS = `
  id,
  outing_days(day),
  outing_participants(user_id, status),
  planned_outings(title, question_title, scheduled_for, status, started_at),
  outing_activities(title, created_at)
`;

export const outingSummariesService = {
  /**
   * Summaries of every outing the user can read, by outing id.
   * @param userId left out of the people who come.
   * @throws Error when the outings or their people cannot be read.
   */
  fetchMySummaries: async (userId: string): Promise<Record<string, OutingSummary>> => {
    const { data, error } = await supabase.from('outings').select(SUMMARY_COLUMNS);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    const findPerson = await fetchPeople(
      rows.flatMap((row) => row.outing_participants.map(({ user_id }) => user_id)),
    );
    return Object.fromEntries(
      rows.map((row) => [row.id, summarizeOuting(row, findPerson, userId)]),
    );
  },
};
