import { supabase } from '@/shared/lib/supabase';
import { outingSummariesService } from '../services/outingSummariesService';
import { useOutingSummariesStore } from '../store/useOutingSummariesStore';

const mockSelect = jest.fn();
jest.mock('@/shared/lib/supabase', () => ({
  supabase: { from: jest.fn(() => ({ select: mockSelect })), rpc: jest.fn() },
}));
const rpc = jest.mocked(supabase.rpc);

const ROW = {
  id: 'o1',
  outing_days: [],
  outing_participants: [
    { user_id: 'alice', status: 'accepted' },
    { user_id: 'bob', status: 'accepted' },
  ],
  planned_outings: [],
  outing_activities: [{ title: 'Bar', created_at: '2026-12-01T00:00:00Z' }],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSelect.mockResolvedValue({ data: [ROW], error: null });
  rpc.mockResolvedValue({
    data: [{ id: 'bob', full_name: 'Bob Martin', email: null, avatar_url: 'bob.jpg' }],
    error: null,
  } as never);
  useOutingSummariesStore.setState({ summariesByOutingId: {} });
});

describe('outing summaries', () => {
  it('are read at once, with the people of every outing', async () => {
    await useOutingSummariesStore.getState().fetchSummaries('alice');
    expect(mockSelect).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('get_profiles', { p_ids: ['alice', 'bob'] });
    expect(useOutingSummariesStore.getState().summariesByOutingId.o1).toEqual({
      themes: ['Bar'],
      proposedDays: [],
      coming: [{ id: 'bob', name: 'Bob Martin', avatarUrl: 'bob.jpg' }],
      waitingCount: 0,
    });
  });

  it('a failure keeps the ones already shown', async () => {
    const { fetchSummaries } = useOutingSummariesStore.getState();
    await fetchSummaries('alice');
    mockSelect.mockResolvedValue({ data: null, error: { message: 'offline' } });
    await expect(outingSummariesService.fetchMySummaries('alice')).rejects.toThrow('offline');
    await fetchSummaries('alice');
    expect(useOutingSummariesStore.getState().summariesByOutingId.o1).toBeDefined();
  });
});
