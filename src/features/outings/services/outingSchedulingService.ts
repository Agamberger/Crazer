import { supabase } from '@/shared/lib/supabase';
import { OutingRow, OutingType, ParticipantStatus } from '@/shared/types';
import {
  AvailabilitySlot,
  DayKey,
  MemberAvailability,
  OutingInvitation,
  OutingMember,
} from '../types/scheduling';
import { normalizeTime } from '../utils/availabilityUtils';

const DEFAULT_MEMBER_NAME = 'Utilisateur';

/** Realtime reuses a channel with the same topic, so each subscription gets a unique one. */
let subscriptionCounter = 0;

export interface CreateOutingWithInvitesPayload {
  title: string;
  outingType: OutingType | null;
  days: DayKey[];
  slots: AvailabilitySlot[];
  inviteeIds: string[];
}

interface ProfileSummary {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
}

const displayNameOf = (profile: ProfileSummary | undefined): string =>
  profile?.full_name?.trim() || profile?.email?.split('@')[0] || DEFAULT_MEMBER_NAME;

/** Profiles go through `get_profiles` (emails are column-restricted on `profiles`). */
const fetchProfiles = async (ids: string[]): Promise<Map<string, ProfileSummary>> => {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.rpc('get_profiles', { p_ids: ids });
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((p) => [p.id, p]));
};

export const outingSchedulingService = {
  /** Creates the undated `draft` outing, its type, its days, the organizer's slots and the invitations atomically. */
  createOutingWithInvites: async (payload: CreateOutingWithInvitesPayload): Promise<string> => {
    const { data, error } = await supabase.rpc('create_outing_with_invites', {
      p_title: payload.title,
      p_days: payload.days,
      p_slots: payload.slots.map(({ day, start, end }) => ({ day, start, end })),
      p_invitee_ids: payload.inviteeIds,
      p_outing_type: payload.outingType ?? undefined,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  /** Accepts (with slots) or declines an invitation. */
  respondToInvitation: async (
    outingId: string,
    status: Exclude<ParticipantStatus, 'invited'>,
    slots: AvailabilitySlot[],
  ): Promise<void> => {
    const { error } = await supabase.rpc('respond_to_outing_invitation', {
      p_outing_id: outingId,
      p_status: status,
      p_slots: slots.map(({ day, start, end }) => ({ day, start, end })),
    });
    if (error) throw new Error(error.message);
  },

  /**
   * Replaces the candidate days (organizer only). Slots of removed days are deleted and their
   * activities move to « Peu importe ».
   * @throws Error when the caller is not the organizer, a new day is past or the chosen day is removed.
   */
  setOutingDays: async (outingId: string, days: DayKey[]): Promise<void> => {
    const { error } = await supabase.rpc('set_outing_days', {
      p_outing_id: outingId,
      p_days: days,
    });
    if (error) throw new Error(error.message);
  },

  /**
   * Invites accepted friends to an existing outing (organizer only); a friend who declined is invited again.
   * @returns the number of newly invited friends.
   * @throws Error when the caller is not the organizer or an invitee is not an accepted friend.
   */
  inviteToOuting: async (outingId: string, inviteeIds: string[]): Promise<number> => {
    const { data, error } = await supabase.rpc('invite_to_outing', {
      p_outing_id: outingId,
      p_invitee_ids: inviteeIds,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  /**
   * Asks a guest for their answer with a notification (organizer only).
   * @throws Error when the guest answered, or was already reminded within a day.
   */
  remindGuest: async (outingId: string, userId: string): Promise<void> => {
    const { error } = await supabase.rpc('remind_outing_guest', {
      p_outing_id: outingId,
      p_user_id: userId,
    });
    if (error) throw new Error(error.message);
  },

  /**
   * Replaces all the slots of the current attendee.
   * @throws Error when the caller does not attend the outing or a slot targets a non candidate day.
   */
  setMySlots: async (outingId: string, slots: AvailabilitySlot[]): Promise<void> => {
    const { error } = await supabase.rpc('set_my_outing_slots', {
      p_outing_id: outingId,
      p_slots: slots.map(({ day, start, end }) => ({ day, start, end })),
    });
    if (error) throw new Error(error.message);
  },

  /**
   * Replaces all the slots of the current attendee, proposing to the group the days that were not.
   * @throws Error when the caller does not attend the outing, a new day is past or the date is chosen.
   */
  voteSlots: async (outingId: string, slots: AvailabilitySlot[]): Promise<void> => {
    const { error } = await supabase.rpc('vote_outing_slots', {
      p_outing_id: outingId,
      p_slots: slots.map(({ day, start, end }) => ({ day, start, end })),
    });
    if (error) throw new Error(error.message);
  },

  fetchOutingDays: async (outingId: string): Promise<DayKey[]> => {
    const { data, error } = await supabase
      .from('outing_days')
      .select('day')
      .eq('outing_id', outingId)
      .order('day', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => row.day);
  },

  fetchAvailabilities: async (outingId: string): Promise<MemberAvailability[]> => {
    const { data, error } = await supabase
      .from('outing_availabilities')
      .select('user_id, day, start_time, end_time')
      .eq('outing_id', outingId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      userId: row.user_id,
      day: row.day,
      start: normalizeTime(row.start_time),
      end: normalizeTime(row.end_time),
    }));
  },

  /** Participants with their profile; the organizer comes first. */
  fetchMembers: async (outingId: string, organizerId: string): Promise<OutingMember[]> => {
    const { data, error } = await supabase
      .from('outing_participants')
      .select('user_id, status, invited_at, reminded_at')
      .eq('outing_id', outingId)
      .order('invited_at', { ascending: true });
    if (error) throw new Error(error.message);

    const rows = data ?? [];
    const profiles = await fetchProfiles(rows.map((row) => row.user_id));
    const members = rows.map((row) => ({
      userId: row.user_id,
      displayName: displayNameOf(profiles.get(row.user_id)),
      avatarUrl: profiles.get(row.user_id)?.avatar_url ?? null,
      status: row.status,
      isOrganizer: row.user_id === organizerId,
      remindedAt: row.reminded_at ?? undefined,
    }));
    return [...members].sort((a, b) => Number(b.isOrganizer) - Number(a.isOrganizer));
  },

  /** Invitations the user has not answered yet, most recent first. */
  fetchMyInvitations: async (userId: string): Promise<OutingInvitation[]> => {
    const { data, error } = await supabase
      .from('outing_participants')
      .select('invited_at, outings(*)')
      .eq('user_id', userId)
      .eq('status', 'invited')
      .order('invited_at', { ascending: false });
    if (error) throw new Error(error.message);

    const rows = (data ?? []).filter(
      (row): row is { invited_at: string; outings: OutingRow } => row.outings !== null,
    );
    const profiles = await fetchProfiles([...new Set(rows.map((row) => row.outings.created_by))]);
    return rows.map((row) => ({
      outing: row.outings,
      organizerName: displayNameOf(profiles.get(row.outings.created_by)),
      invitedAt: row.invited_at,
    }));
  },

  /** Outings the user is linked to without attending (invitation pending or declined). */
  fetchMyNonAttendingOutingIds: async (userId: string): Promise<string[]> => {
    const { data, error } = await supabase
      .from('outing_participants')
      .select('outing_id')
      .eq('user_id', userId)
      .in('status', ['invited', 'declined']);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => row.outing_id);
  },

  /** Live updates of participants, candidate days and availabilities. Returns the unsubscribe function. */
  subscribeToOutingScheduling: (outingId: string, onChange: () => void): (() => void) => {
    const filter = `outing_id=eq.${outingId}`;
    subscriptionCounter += 1;
    const channel = supabase
      .channel(`outing-scheduling-${outingId}-${subscriptionCounter}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'outing_participants', filter },
        onChange,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'outing_days', filter },
        onChange,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'outing_availabilities', filter },
        onChange,
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
