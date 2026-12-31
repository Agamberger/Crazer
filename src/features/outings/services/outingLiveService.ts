import { supabase } from '@/shared/lib/supabase';
import { OutingPresence, PresenceStatus } from '../types/live';

/** Realtime reuses a channel with the same topic, so each subscription gets a unique one. */
let subscriptionCounter = 0;

const PRESENCES: ReadonlyArray<PresenceStatus> = ['on_the_way', 'here', 'left'];

const check = ({ error }: { error: { message: string } | null }): void => {
  if (error) throw new Error(error.message);
};

/** An outing in progress. Every method throws on failure. */
export const outingLiveService = {
  fetchPresences: async (outingId: string): Promise<OutingPresence[]> => {
    const { data, error } = await supabase
      .from('outing_presences')
      .select('user_id, status')
      .eq('outing_id', outingId);
    if (error) throw new Error(error.message);
    return (data ?? []).flatMap((row) => {
      const status = PRESENCES.find((value) => value === row.status);
      return status ? [{ userId: row.user_id, status }] : [];
    });
  },

  /** The outing begins now, with its first step. */
  start: async (outingId: string): Promise<void> =>
    check(await supabase.rpc('start_outing', { p_outing_id: outingId })),

  /** The group goes to a step; the one in progress is done. */
  startStep: async (stepId: string): Promise<void> =>
    check(await supabase.rpc('start_outing_step', { p_step_id: stepId })),

  /** Pushes a step to come (and the next ones it reaches). */
  delayStep: async (stepId: string, minutes: number): Promise<void> =>
    check(await supabase.rpc('delay_outing_step', { p_step_id: stepId, p_minutes: minutes })),

  /** `stepId`: the step the user says they are at, refused once the group has left it. */
  setPresence: async (outingId: string, status: PresenceStatus, stepId?: string): Promise<void> =>
    check(
      await supabase.rpc('set_outing_presence', {
        p_outing_id: outingId,
        p_status: status,
        p_step_id: stepId,
      }),
    ),

  finish: async (outingId: string): Promise<void> =>
    check(await supabase.rpc('finish_outing', { p_outing_id: outingId })),

  /** Back to the last step of a finished outing. */
  resume: async (outingId: string): Promise<void> =>
    check(await supabase.rpc('resume_outing', { p_outing_id: outingId })),

  /** Live presences. Returns the unsubscribe function. */
  subscribeToPresences: (outingId: string, onChange: () => void): (() => void) => {
    subscriptionCounter += 1;
    const channel = supabase
      .channel(`outing-presences-${outingId}-${subscriptionCounter}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'outing_presences',
          filter: `outing_id=eq.${outingId}`,
        },
        onChange,
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
