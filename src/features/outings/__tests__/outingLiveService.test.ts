import { supabase } from '@/shared/lib/supabase';
import { outingLiveService } from '../services/outingLiveService';
import { useOutingLiveStore } from '../store/useOutingLiveStore';
import { useOutingsStore } from '../store/useOutingsStore';

const mockEq = jest.fn();
jest.mock('@/shared/lib/supabase', () => ({
  supabase: { rpc: jest.fn(), from: () => ({ select: () => ({ eq: mockEq }) }) },
}));
const rpc = supabase.rpc as unknown as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  rpc.mockResolvedValue({ error: null });
  mockEq.mockResolvedValue({ data: [{ user_id: 'bob', status: 'here' }], error: null });
  useOutingLiveStore.setState(useOutingLiveStore.getInitialState(), true);
});

describe('outingLiveService', () => {
  it.each([
    ['start_outing', () => outingLiveService.start('o1'), { p_outing_id: 'o1' }],
    ['start_outing_step', () => outingLiveService.startStep('s1'), { p_step_id: 's1' }],
    [
      'delay_outing_step',
      () => outingLiveService.delayStep('s1', 30),
      { p_step_id: 's1', p_minutes: 30 },
    ],
    [
      'set_outing_presence',
      () => outingLiveService.setPresence('o1', 'here', 's1'),
      { p_outing_id: 'o1', p_status: 'here', p_step_id: 's1' },
    ],
    ['finish_outing', () => outingLiveService.finish('o1'), { p_outing_id: 'o1' }],
    ['resume_outing', () => outingLiveService.resume('o1'), { p_outing_id: 'o1' }],
  ])('%s', async (name, action, args) => {
    await action();
    expect(rpc).toHaveBeenCalledWith(name, args);
    rpc.mockResolvedValue({ error: { message: 'boom' } });
    await expect(action()).rejects.toThrow('boom');
  });

  it('ignores a state this version does not know', async () => {
    mockEq.mockResolvedValue({
      data: [
        { user_id: 'bob', status: 'here' },
        { user_id: 'carl', status: 'teleported' },
      ],
      error: null,
    });
    expect(await outingLiveService.fetchPresences('o1')).toEqual([
      { userId: 'bob', status: 'here' },
    ]);
  });
});

describe('useOutingLiveStore', () => {
  it('reloads the outing after an action, and keeps the presences when a reload fails', async () => {
    const refreshOuting = jest.fn();
    useOutingsStore.setState({ refreshOuting });
    await useOutingLiveStore.getState().run('o1', () => outingLiveService.start('o1'));
    expect(refreshOuting).toHaveBeenCalledWith('o1');

    // Refused because the page was out of date: it is brought up to date.
    const refused = async () => Promise.reject(new Error('the group is not at this step'));
    await expect(useOutingLiveStore.getState().run('o1', refused)).rejects.toThrow();
    expect(refreshOuting).toHaveBeenCalledTimes(2);

    mockEq.mockResolvedValue({ data: null, error: { message: 'offline' } });
    await useOutingLiveStore.getState().fetchPresences('o1');
    expect(useOutingLiveStore.getState()).toMatchObject({
      isSaving: false,
      presencesByOutingId: { o1: [{ userId: 'bob', status: 'here' }] },
    });
  });
});
