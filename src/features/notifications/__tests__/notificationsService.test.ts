import { supabase } from '@/shared/lib/supabase';
import { notificationsService } from '../services/notificationsService';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '../types';

jest.mock('@/shared/lib/supabase', () => ({
  supabase: { from: jest.fn(), rpc: jest.fn() },
}));

const TOKEN = 'ExponentPushToken[abc]';

describe('notificationsService', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('registerPushToken', () => {
    it('calls the register_push_token RPC', async () => {
      (supabase.rpc as jest.Mock).mockResolvedValue({ error: null });
      await notificationsService.registerPushToken(TOKEN, 'ios', 'iPhone de Sam');
      expect(supabase.rpc).toHaveBeenCalledWith('register_push_token', {
        p_token: TOKEN,
        p_platform: 'ios',
        p_device_name: 'iPhone de Sam',
      });
    });

    it('omits the device name when unknown', async () => {
      (supabase.rpc as jest.Mock).mockResolvedValue({ error: null });
      await notificationsService.registerPushToken(TOKEN, 'android', null);
      expect(supabase.rpc).toHaveBeenCalledWith('register_push_token', {
        p_token: TOKEN,
        p_platform: 'android',
        p_device_name: undefined,
      });
    });

    it('throws a readable error when the RPC fails', async () => {
      (supabase.rpc as jest.Mock).mockResolvedValue({ error: { message: 'boom' } });
      await expect(notificationsService.registerPushToken(TOKEN, 'ios', null)).rejects.toThrow(
        'Impossible d’enregistrer l’appareil pour les notifications : boom',
      );
    });
  });

  describe('unregisterPushToken', () => {
    it('deletes the row of this token', async () => {
      const eq = jest.fn().mockResolvedValue({ error: null });
      const del = jest.fn().mockReturnValue({ eq });
      (supabase.from as jest.Mock).mockReturnValue({ delete: del });

      await notificationsService.unregisterPushToken(TOKEN);

      expect(supabase.from).toHaveBeenCalledWith('push_tokens');
      expect(eq).toHaveBeenCalledWith('token', TOKEN);
    });

    it('throws when the delete fails', async () => {
      const eq = jest.fn().mockResolvedValue({ error: { message: 'nope' } });
      (supabase.from as jest.Mock).mockReturnValue({ delete: () => ({ eq }) });
      await expect(notificationsService.unregisterPushToken(TOKEN)).rejects.toThrow('nope');
    });
  });

  describe('fetchPreferences', () => {
    const mockSelect = (result: unknown) => {
      const maybeSingle = jest.fn().mockResolvedValue(result);
      const eq = jest.fn().mockReturnValue({ maybeSingle });
      (supabase.from as jest.Mock).mockReturnValue({ select: () => ({ eq }) });
      return eq;
    };

    it('maps the stored row to camelCase preferences', async () => {
      const eq = mockSelect({
        data: { friends: false, outing_invites: true, outing_updates: false },
        error: null,
      });
      const prefs = await notificationsService.fetchPreferences('user-1');
      expect(eq).toHaveBeenCalledWith('user_id', 'user-1');
      expect(prefs).toEqual({ friends: false, outingInvites: true, outingUpdates: false });
    });

    it('enables everything for a user who never saved preferences', async () => {
      mockSelect({ data: null, error: null });
      expect(await notificationsService.fetchPreferences('user-1')).toEqual(
        DEFAULT_NOTIFICATION_PREFERENCES,
      );
    });

    it('throws when the read fails', async () => {
      mockSelect({ data: null, error: { message: 'denied' } });
      await expect(notificationsService.fetchPreferences('user-1')).rejects.toThrow('denied');
    });
  });

  describe('savePreferences', () => {
    it('upserts the preferences of the user', async () => {
      const upsert = jest.fn().mockResolvedValue({ error: null });
      (supabase.from as jest.Mock).mockReturnValue({ upsert });

      await notificationsService.savePreferences('user-1', {
        friends: true,
        outingInvites: false,
        outingUpdates: true,
      });

      expect(supabase.from).toHaveBeenCalledWith('notification_preferences');
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-1',
          friends: true,
          outing_invites: false,
          outing_updates: true,
        }),
        { onConflict: 'user_id' },
      );
    });

    it('throws when the upsert fails', async () => {
      (supabase.from as jest.Mock).mockReturnValue({
        upsert: jest.fn().mockResolvedValue({ error: { message: 'locked' } }),
      });
      await expect(
        notificationsService.savePreferences('user-1', DEFAULT_NOTIFICATION_PREFERENCES),
      ).rejects.toThrow('locked');
    });
  });
});
