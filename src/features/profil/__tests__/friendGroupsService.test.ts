import { supabase } from '@/shared/lib/supabase';
import { friendGroupsService } from '../services/friendGroupsService';

jest.mock('@/shared/lib/supabase', () => ({ supabase: { from: jest.fn(), rpc: jest.fn() } }));

const from = supabase.from as jest.Mock;
const rpc = supabase.rpc as jest.Mock;

describe('friendGroupsService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('lists the groups with the ids of their members', async () => {
    const order = jest.fn().mockResolvedValue({
      data: [{ id: 'g1', name: 'Les colocs', friend_group_members: [{ user_id: 'bob' }] }],
      error: null,
    });
    from.mockReturnValue({ select: () => ({ order }) });
    expect(await friendGroupsService.listGroups()).toEqual([
      { id: 'g1', name: 'Les colocs', memberIds: ['bob'] },
    ]);
  });

  it('creates a group with its members at once', async () => {
    rpc.mockResolvedValue({ data: 'g1', error: null });
    expect(await friendGroupsService.createGroup('Foot', ['bob', 'ines'])).toBe('g1');
    expect(rpc).toHaveBeenCalledWith('create_friend_group', {
      p_name: 'Foot',
      p_member_ids: ['bob', 'ines'],
    });
  });

  it('throws when the database refuses', async () => {
    const refused = { data: null, error: { message: 'refused' } };
    rpc.mockResolvedValue(refused);
    from.mockReturnValue({
      update: () => ({ eq: () => ({ select: () => ({ single: async () => refused }) }) }),
      delete: () => ({ eq: async () => refused }),
      select: () => ({ order: async () => refused }),
    });
    await expect(friendGroupsService.createGroup('Foot', [])).rejects.toThrow('refused');
    await expect(friendGroupsService.renameGroup('g1', 'Foot')).rejects.toThrow('refused');
    await expect(friendGroupsService.deleteGroup('g1')).rejects.toThrow('refused');
    await expect(friendGroupsService.listGroups()).rejects.toThrow('refused');
  });
});
