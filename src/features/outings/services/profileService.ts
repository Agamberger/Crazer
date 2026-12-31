import { supabase } from '@/shared/lib/supabase';
import { TicketPerson } from '../types/creation';

const DEFAULT_MEMBER_NAME = 'Utilisateur';

/** Gives the person behind an id, with a default name when they cannot be read. */
export type PersonFinder = (userId: string) => TicketPerson;

/**
 * Loads people by their ids, through `get_profiles` (emails are column-restricted on `profiles`).
 * @throws Error when the profiles cannot be read.
 */
export const fetchPeople = async (ids: ReadonlyArray<string>): Promise<PersonFinder> => {
  const people = new Map<string, TicketPerson>();
  if (ids.length > 0) {
    const { data, error } = await supabase.rpc('get_profiles', { p_ids: [...new Set(ids)] });
    if (error) throw new Error(error.message);
    for (const { id, full_name, email, avatar_url } of data ?? []) {
      const name = full_name?.trim() || email?.split('@')[0] || DEFAULT_MEMBER_NAME;
      people.set(id, { id, name, avatarUrl: avatar_url });
    }
  }
  return (id) => people.get(id) ?? { id, name: DEFAULT_MEMBER_NAME, avatarUrl: null };
};
