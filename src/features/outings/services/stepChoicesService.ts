import { supabase } from '@/shared/lib/supabase';
import { OutingStepOptionRow, OutingStepVoteRow } from '@/shared/types';
import { OutingPlace, StepChoice, StepChoicesData, StepOption } from '../types/thread';

/** Realtime reuses a channel with the same topic, so each subscription gets a unique one. */
let subscriptionCounter = 0;

const rowToOption = (row: OutingStepOptionRow): StepOption => ({
  id: row.id,
  stepId: row.step_id,
  title: row.title,
  placeId: row.place_id,
  createdAt: row.created_at,
});

const rowToChoice = (row: OutingStepVoteRow): StepChoice => ({
  stepId: row.step_id,
  optionId: row.option_id,
  userId: row.user_id,
  isGroup: row.is_group,
});

const fetchOptions = async (outingId: string): Promise<StepOption[]> => {
  const { data, error } = await supabase
    .from('outing_step_options')
    .select('*')
    .eq('outing_id', outingId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToOption);
};

const fetchChoices = async (outingId: string): Promise<StepChoice[]> => {
  const { data, error } = await supabase
    .from('outing_step_votes')
    .select('*')
    .eq('outing_id', outingId);
  if (error) throw new Error(error.message);
  return (data ?? []).map(rowToChoice);
};

const fetchPlaces = async (outingId: string): Promise<OutingPlace[]> => {
  const { data, error } = await supabase.rpc('outing_map_places', { p_outing_id: outingId });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name ?? null,
    address: row.address ?? null,
    category: row.category ?? null,
    googlePlaceId: row.google_place_id ?? null,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    isPublic: row.is_public === true,
    isMine: row.is_mine === true,
  }));
};

/** Options of the steps of an outing. Every method throws on failure. */
export const stepChoicesService = {
  fetchStepChoices: async (outingId: string): Promise<StepChoicesData> => {
    const [options, choices, places] = await Promise.all([
      fetchOptions(outingId),
      fetchChoices(outingId),
      fetchPlaces(outingId),
    ]);
    return { options, choices, places };
  },

  /** Adds an option (chosen by its author); an existing title is chosen instead. */
  proposeOption: async (stepId: string, title: string, placeId: string | null): Promise<void> => {
    const { error } = await supabase.rpc('propose_step_option', {
      p_step_id: stepId,
      p_title: title.trim(),
      p_place_id: placeId ?? undefined,
    });
    if (error) throw new Error(error.message);
  },

  /**
   * Adds an option to the user's choices, or withdraws it. Once the group is split, a chosen
   * option becomes the group of the user.
   */
  chooseOption: async (optionId: string, chosen: boolean): Promise<void> => {
    const { error } = await supabase.rpc('choose_step_option', {
      p_option_id: optionId,
      p_chosen: chosen,
    });
    if (error) throw new Error(error.message);
  },

  /**
   * Organizer: everybody at `optionId`, or one group per chosen option when `null` (each person
   * goes to the most wanted of their choices).
   */
  decideStep: async (stepId: string, optionId: string | null): Promise<void> => {
    const { error } = await supabase.rpc('decide_outing_step', {
      p_step_id: stepId,
      p_option_id: optionId ?? undefined,
    });
    if (error) throw new Error(error.message);
  },

  /** Organizer: back to the question, with its options and all the choices. */
  reopenStep: async (stepId: string): Promise<void> => {
    const { error } = await supabase.rpc('reopen_outing_step', { p_step_id: stepId });
    if (error) throw new Error(error.message);
  },

  /** Live updates of the outing itself (date, name), its steps, options and choices. Returns the unsubscribe function. */
  subscribeToSteps: (outingId: string, onChange: () => void): (() => void) => {
    const filter = `outing_id=eq.${outingId}`;
    subscriptionCounter += 1;
    const on = { event: '*', schema: 'public', filter } as const;
    const channel = supabase
      .channel(`outing-steps-${outingId}-${subscriptionCounter}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'outings', filter: `id=eq.${outingId}` },
        onChange,
      )
      .on('postgres_changes', { ...on, table: 'planned_outings' }, onChange)
      .on('postgres_changes', { ...on, table: 'outing_step_options' }, onChange)
      .on('postgres_changes', { ...on, table: 'outing_step_votes' }, onChange)
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
