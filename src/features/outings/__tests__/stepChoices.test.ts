import { supabase } from '@/shared/lib/supabase';
import { stepChoicesService } from '../services/stepChoicesService';
import { useOutingsStore } from '../store/useOutingsStore';
import { useStepChoicesStore } from '../store/useStepChoicesStore';

jest.mock('@/shared/lib/supabase', () => ({
  supabase: { from: jest.fn(), rpc: jest.fn(), channel: jest.fn(), removeChannel: jest.fn() },
}));

const from = supabase.from as jest.Mock;
const rpc = supabase.rpc as jest.Mock;
const fetchPlannedOutings = jest.fn();

/** Query returning `data` whatever is chained on it. */
const query = (data: unknown) => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    then: (resolve: (result: unknown) => unknown) =>
      Promise.resolve({ data, error: null }).then(resolve),
  };
  return chain;
};

const TABLES: Record<string, unknown> = {
  outing_step_options: [
    {
      id: 'ramen',
      step_id: 's1',
      outing_id: 'o1',
      title: 'Ramen',
      place_id: 'p1',
      proposed_by: 'bob',
      created_at: 't',
    },
  ],
  outing_step_votes: [
    {
      step_id: 's1',
      option_id: 'ramen',
      user_id: 'bob',
      outing_id: 'o1',
      is_group: false,
      created_at: 't',
    },
  ],
};

const DATA = {
  options: [{ id: 'ramen', stepId: 's1', title: 'Ramen', placeId: 'p1', createdAt: 't' }],
  choices: [{ stepId: 's1', optionId: 'ramen', userId: 'bob', isGroup: false }],
  places: [
    {
      id: 'p1',
      name: 'Ramen',
      address: null,
      category: 'resto',
      googlePlaceId: null,
      latitude: 48,
      longitude: 2,
      isPublic: true,
      isMine: false,
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  useStepChoicesStore.setState(useStepChoicesStore.getInitialState(), true);
  useOutingsStore.setState({ fetchPlannedOutings });
  from.mockImplementation((table: string) => query(TABLES[table]));
  rpc.mockImplementation((name: string) =>
    Promise.resolve({
      data:
        name === 'outing_map_places'
          ? [
              {
                id: 'p1',
                name: 'Ramen',
                address: null,
                category: 'resto',
                google_place_id: null,
                latitude: 48,
                longitude: 2,
                is_public: true,
              },
            ]
          : null,
      error: null,
    }),
  );
});

describe('stepChoicesService', () => {
  it('loads the options, choices and places of an outing', async () => {
    await expect(stepChoicesService.fetchStepChoices('o1')).resolves.toEqual(DATA);
  });

  it('a place is private unless the database says it is public', async () => {
    rpc.mockResolvedValue({
      data: [{ id: 'p1', name: 'Chez Bob', is_public: false, is_mine: true }],
      error: null,
    });
    const { places } = await stepChoicesService.fetchStepChoices('o1');
    expect(places).toEqual([expect.objectContaining({ id: 'p1', isPublic: false, isMine: true })]);
  });

  it('proposes an option with a trimmed title', async () => {
    await stepChoicesService.proposeOption('s1', ' Pizza ', null);
    expect(rpc).toHaveBeenCalledWith('propose_step_option', {
      p_step_id: 's1',
      p_title: 'Pizza',
      p_place_id: undefined,
    });
  });

  it('throws the message of the database', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'only the organizer can decide' } });
    await expect(stepChoicesService.decideStep('s1', null)).rejects.toThrow(
      'only the organizer can decide',
    );
  });

  it('subscribes to the outing, its steps, options and choices, and unsubscribes', () => {
    const channel = { on: jest.fn(), subscribe: jest.fn() };
    channel.on.mockReturnValue(channel);
    channel.subscribe.mockReturnValue(channel);
    (supabase.channel as jest.Mock).mockReturnValue(channel);

    const unsubscribe = stepChoicesService.subscribeToSteps('o1', jest.fn());
    expect(channel.on.mock.calls.map(([, { table, filter }]) => [table, filter])).toEqual([
      ['outings', 'id=eq.o1'],
      ['planned_outings', 'outing_id=eq.o1'],
      ['outing_step_options', 'outing_id=eq.o1'],
      ['outing_step_votes', 'outing_id=eq.o1'],
    ]);
    unsubscribe();
    expect(supabase.removeChannel).toHaveBeenCalledWith(channel);
  });
});

describe('useStepChoicesStore', () => {
  it('reloads the choices and the steps after an action', async () => {
    await useStepChoicesStore.getState().chooseOption('o1', 'ramen', true);
    expect(rpc).toHaveBeenCalledWith('choose_step_option', {
      p_option_id: 'ramen',
      p_chosen: true,
    });
    expect(useStepChoicesStore.getState().choicesByOutingId.o1).toEqual(DATA);
    expect(fetchPlannedOutings).toHaveBeenCalledWith('o1');
    expect(useStepChoicesStore.getState().isSaving).toBe(false);
  });

  it('reports a failed action and stops saving', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(useStepChoicesStore.getState().reopenStep('o1', 's1')).rejects.toThrow('boom');
    expect(useStepChoicesStore.getState().isSaving).toBe(false);
  });

  it('keeps the loaded data when a reload fails', async () => {
    await useStepChoicesStore.getState().fetchStepChoices('o1');
    rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    await useStepChoicesStore.getState().fetchStepChoices('o1');
    expect(useStepChoicesStore.getState().choicesByOutingId.o1).toEqual(DATA);
    expect(useStepChoicesStore.getState().failedByOutingId.o1).toBe(true);
    rpc.mockResolvedValue({ data: [], error: null });
    await useStepChoicesStore.getState().fetchStepChoices('o1');
    expect(useStepChoicesStore.getState().failedByOutingId.o1).toBe(false);
  });
});
