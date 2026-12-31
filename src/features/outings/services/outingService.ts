import { supabase } from '@/shared/lib/supabase';
import {
  OutingInsert,
  OutingRow,
  OutingUpdate,
  PlannedOutingInsert,
  PlannedOutingRow,
  PlannedOutingUpdate,
} from '@/shared/types';

/** The columns of an outing, and until when it lasts (computed by the database). */
const OUTING_COLUMNS = '*, lasts_until';

export const outingService = {
  /**
   * Fetches outings accessible by current user, most recent first. Outings without a date come first, the last created on top.
   */
  fetchMyOutings: async (): Promise<OutingRow[]> => {
    const { data, error } = await supabase
      .from('outings')
      .select(OUTING_COLUMNS)
      .order('start_date', { ascending: false, nullsFirst: true })
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return data || [];
  },

  /**
   * Fetches a specific outing by its unique ID.
   */
  getOutingById: async (id: string): Promise<OutingRow> => {
    const { data, error } = await supabase
      .from('outings')
      .select(OUTING_COLUMNS)
      .eq('id', id)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  },

  /**
   * Creates a new outing record in Supabase.
   */
  createOuting: async (payload: OutingInsert): Promise<OutingRow> => {
    const { data, error } = await supabase
      .from('outings')
      .insert(payload)
      .select(OUTING_COLUMNS)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  },

  /**
   * Updates an existing outing in Supabase.
   */
  updateOuting: async (id: string, updates: OutingUpdate): Promise<OutingRow> => {
    const { data, error } = await supabase
      .from('outings')
      .update(updates)
      .eq('id', id)
      .select(OUTING_COLUMNS)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  },

  /**
   * Chooses the day of an outing, which becomes `planned`, or takes it back (`null`): it is a
   * `draft` again.
   * @returns the outing, up to date.
   * @throws Error when the caller may not choose the day, or the outing has begun.
   */
  setOutingDate: async (id: string, startDate: string | null): Promise<OutingRow> => {
    const { error } = await supabase.rpc('set_outing_date', {
      p_outing_id: id,
      p_start_date: startDate ?? undefined,
    });
    if (error) throw new Error(error.message);
    return outingService.getOutingById(id);
  },

  /**
   * Deletes an outing by ID.
   */
  deleteOuting: async (id: string): Promise<void> => {
    const { error } = await supabase.from('outings').delete().eq('id', id);

    if (error) {
      throw new Error(error.message);
    }
  },

  // ── Planned Outings (steps) ──────────────────────────────────────────────────

  /**
   * Fetches all planned outings for a given outing, ordered by scheduled_for ASC.
   */
  fetchPlannedOutings: async (outingId: string): Promise<PlannedOutingRow[]> => {
    const { data, error } = await supabase
      .from('planned_outings')
      .select('*')
      .eq('outing_id', outingId)
      .order('scheduled_for', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return data || [];
  },

  /**
   * Creates a new planned outing (step) for an outing.
   */
  createPlannedOuting: async (payload: PlannedOutingInsert): Promise<PlannedOutingRow> => {
    let createdBy = payload.created_by;
    if (!createdBy) {
      const { data } = await supabase.auth.getUser();
      if (data?.user?.id) {
        createdBy = data.user.id;
      }
    }

    const { data, error } = await supabase
      .from('planned_outings')
      .insert({
        ...payload,
        ...(createdBy ? { created_by: createdBy } : {}),
      })
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  },

  /**
   * Updates an existing planned outing (step).
   */
  updatePlannedOuting: async (
    id: string,
    updates: PlannedOutingUpdate,
  ): Promise<PlannedOutingRow> => {
    const { data, error } = await supabase
      .from('planned_outings')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  },

  /**
   * Deletes a planned outing by ID.
   * @throws Error when nothing was deleted: the policies leave out, without an error, a step the
   * user may not delete.
   */
  deletePlannedOuting: async (id: string): Promise<void> => {
    const { data, error } = await supabase
      .from('planned_outings')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) {
      throw new Error(error.message);
    }
    if (!data || data.length === 0) {
      throw new Error('This step was not deleted.');
    }
  },
};
