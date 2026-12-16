import { supabase } from '@/shared/lib/supabase';
import { parseEwkbPoint } from '@/shared/utils/geography';
import {
  ActivityVote,
  OutingActivityRow,
  OutingActivityVoteRow,
  PlaceSource,
} from '@/shared/types';
import { ActivityPlace, ActivityVoteEntry, OutingActivity } from '../types/activities';

const UNIQUE_VIOLATION = '23505';

/** Realtime reuses a channel with the same topic, so each subscription gets a unique one. */
let subscriptionCounter = 0;

export interface ProposeActivityPayload {
  outingId: string;
  userId: string;
  title: string;
  note: string | null;
  placeId: string | null;
}

const ACTIVITY_COLUMNS = '*, places(id, name, address, source, source_id, location)';

interface EmbeddedPlaceRow {
  id: string;
  name: string | null;
  address: string | null;
  source: PlaceSource;
  source_id: string | null;
  /** Hex EWKB of the PostGIS point (typed `unknown` by the generated types), `null` for Google. */
  location: unknown;
}

type ActivityRowWithPlace = OutingActivityRow & { places: EmbeddedPlaceRow | null };

const toActivityPlace = (row: EmbeddedPlaceRow | null): ActivityPlace | null => {
  if (!row) return null;
  const position = parseEwkbPoint(row.location);
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    googlePlaceId: row.source === 'google' ? row.source_id : null,
    latitude: position?.latitude ?? null,
    longitude: position?.longitude ?? null,
  };
};

const rowToActivity = (row: ActivityRowWithPlace): OutingActivity => ({
  id: row.id,
  outingId: row.outing_id,
  title: row.title,
  note: row.note,
  proposedBy: row.proposed_by,
  place: toActivityPlace(row.places),
  createdAt: row.created_at,
});

const rowToVote = (row: OutingActivityVoteRow): ActivityVoteEntry => ({
  activityId: row.activity_id,
  userId: row.user_id,
  vote: row.vote,
});

export const activityVotesService = {
  fetchActivities: async (outingId: string): Promise<OutingActivity[]> => {
    const { data, error } = await supabase
      .from('outing_activities')
      .select(ACTIVITY_COLUMNS)
      .eq('outing_id', outingId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map(rowToActivity);
  },

  fetchVotes: async (outingId: string): Promise<ActivityVoteEntry[]> => {
    const { data, error } = await supabase
      .from('outing_activity_votes')
      .select('*')
      .eq('outing_id', outingId);
    if (error) throw new Error(error.message);
    return (data ?? []).map(rowToVote);
  },

  proposeActivity: async (payload: ProposeActivityPayload): Promise<OutingActivity> => {
    const { data, error } = await supabase
      .from('outing_activities')
      .insert({
        outing_id: payload.outingId,
        proposed_by: payload.userId,
        title: payload.title.trim(),
        note: payload.note?.trim() || null,
        place_id: payload.placeId,
      })
      .select(ACTIVITY_COLUMNS)
      .single();
    if (error) throw new Error(error.message);
    return rowToActivity(data);
  },

  deleteActivity: async (activityId: string): Promise<void> => {
    const { error } = await supabase.from('outing_activities').delete().eq('id', activityId);
    if (error) throw new Error(error.message);
  },

  /**
   * Saves the user's vote: updates the existing one, else inserts it.
   * (An `upsert` would rewrite `activity_id`, which is not updatable.)
   */
  castVote: async (
    outingId: string,
    activityId: string,
    userId: string,
    vote: ActivityVote,
  ): Promise<void> => {
    const updateExisting = async (): Promise<number> => {
      const { data, error } = await supabase
        .from('outing_activity_votes')
        .update({ vote, updated_at: new Date().toISOString() })
        .eq('activity_id', activityId)
        .eq('user_id', userId)
        .select('id');
      if (error) throw new Error(error.message);
      return (data ?? []).length;
    };

    if ((await updateExisting()) > 0) return;

    const { error: insertError } = await supabase
      .from('outing_activity_votes')
      .insert({ outing_id: outingId, activity_id: activityId, user_id: userId, vote });
    if (!insertError) return;
    if (insertError.code === UNIQUE_VIOLATION && (await updateExisting()) > 0) return;
    throw new Error(insertError.message);
  },

  removeVote: async (activityId: string, userId: string): Promise<void> => {
    const { error } = await supabase
      .from('outing_activity_votes')
      .delete()
      .eq('activity_id', activityId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
  },

  /**
   * Places an activity of the pool in the programme (any attendee); the database moves the
   * steps the new one overlaps.
   * @returns the id of the new step.
   * @throws Error when the user does not attend or the activity is already placed.
   */
  placeActivity: async (
    activityId: string,
    scheduledFor: string,
    durationMin: number,
  ): Promise<string> => {
    const { data, error } = await supabase.rpc('place_outing_activity', {
      p_activity_id: activityId,
      p_scheduled_for: scheduledFor,
      p_duration_min: durationMin,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  /** Live updates of activities and votes. Returns the unsubscribe function. */
  subscribeToActivities: (outingId: string, onChange: () => void): (() => void) => {
    const filter = `outing_id=eq.${outingId}`;
    subscriptionCounter += 1;
    const channel = supabase
      .channel(`outing-activities-${outingId}-${subscriptionCounter}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'outing_activities', filter },
        onChange,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'outing_activity_votes', filter },
        onChange,
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
