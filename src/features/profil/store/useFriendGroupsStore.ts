import { create } from 'zustand';
import { bindSetToSession, registerUserScopedStore } from '@/shared/store/sessionReset';
import { friendGroupsService } from '../services/friendGroupsService';
import { FriendGroup } from '../types';

interface FriendGroupsState {
  groups: FriendGroup[];
  /** Keeps the groups already known when they cannot be loaded: they are only a shortcut. */
  fetchGroups: () => Promise<void>;
  /** @returns whether the group is saved. */
  createGroup: (name: string, memberIds: ReadonlyArray<string>) => Promise<boolean>;
  /** @returns whether the group is renamed. */
  renameGroup: (groupId: string, name: string) => Promise<boolean>;
  /** @returns whether the group is deleted. */
  deleteGroup: (groupId: string) => Promise<boolean>;
}

const succeeds = async (action: () => Promise<void>): Promise<boolean> => {
  try {
    await action();
    return true;
  } catch (error: unknown) {
    console.warn('[friendGroups]', error);
    return false;
  }
};

export const useFriendGroupsStore = create<FriendGroupsState>((set) => ({
  groups: [],

  fetchGroups: async () => {
    const setLive = bindSetToSession(set);
    await succeeds(async () => setLive({ groups: await friendGroupsService.listGroups() }));
  },

  createGroup: (name, memberIds) => {
    const setLive = bindSetToSession(set);
    return succeeds(async () => {
      const id = await friendGroupsService.createGroup(name, memberIds);
      setLive(({ groups }) => ({ groups: [...groups, { id, name, memberIds: [...memberIds] }] }));
    });
  },

  renameGroup: (groupId, name) => {
    const setLive = bindSetToSession(set);
    return succeeds(async () => {
      await friendGroupsService.renameGroup(groupId, name);
      setLive(({ groups }) => ({
        groups: groups.map((group) => (group.id === groupId ? { ...group, name } : group)),
      }));
    });
  },

  deleteGroup: (groupId) => {
    const setLive = bindSetToSession(set);
    return succeeds(async () => {
      await friendGroupsService.deleteGroup(groupId);
      setLive(({ groups }) => ({ groups: groups.filter(({ id }) => id !== groupId) }));
    });
  },
}));

registerUserScopedStore(useFriendGroupsStore);
