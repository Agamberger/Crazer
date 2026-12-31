import { resetUserScopedStores } from '@/shared/store/sessionReset';
import { friendGroupsService } from '../services/friendGroupsService';
import { useFriendGroupsStore } from '../store/useFriendGroupsStore';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

const colocs = { id: 'g1', name: 'Les colocs', memberIds: ['bob', 'ines'] };
const groups = () => useFriendGroupsStore.getState().groups;

describe('useFriendGroupsStore', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    useFriendGroupsStore.setState({ groups: [colocs] });
  });
  afterEach(() => jest.restoreAllMocks());

  it('follows what is created, renamed and deleted', async () => {
    jest.spyOn(friendGroupsService, 'createGroup').mockResolvedValue('g2');
    jest.spyOn(friendGroupsService, 'renameGroup').mockResolvedValue();
    jest.spyOn(friendGroupsService, 'deleteGroup').mockResolvedValue();
    const store = useFriendGroupsStore.getState();
    expect(await store.createGroup('Foot', ['tom', 'bob'])).toBe(true);
    expect(await store.renameGroup('g1', 'La coloc')).toBe(true);
    expect(groups()).toEqual([
      { ...colocs, name: 'La coloc' },
      { id: 'g2', name: 'Foot', memberIds: ['tom', 'bob'] },
    ]);
    expect(await store.deleteGroup('g1')).toBe(true);
    expect(groups().map(({ id }) => id)).toEqual(['g2']);
  });

  it('keeps the groups as they were after a failure', async () => {
    const failure = new Error('network');
    jest.spyOn(friendGroupsService, 'listGroups').mockRejectedValue(failure);
    jest.spyOn(friendGroupsService, 'renameGroup').mockRejectedValue(failure);
    const store = useFriendGroupsStore.getState();
    await store.fetchGroups();
    expect(await store.renameGroup('g1', 'La coloc')).toBe(false);
    expect(groups()).toEqual([colocs]);
  });

  it('ignores the groups of the former account', async () => {
    let answer: (value: (typeof colocs)[]) => void = () => undefined;
    jest
      .spyOn(friendGroupsService, 'listGroups')
      .mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const loading = useFriendGroupsStore.getState().fetchGroups();
    resetUserScopedStores();
    answer([colocs]);
    await loading;
    expect(groups()).toEqual([]);
  });
});
