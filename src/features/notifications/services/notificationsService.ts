import { supabase } from '@/shared/lib/supabase';
import { DEFAULT_NOTIFICATION_PREFERENCES, NotificationPreferences, PushPlatform } from '../types';

export const notificationsService = {
  /** Links this device's push token to the signed-in user (moves it from a previous account). */
  async registerPushToken(
    token: string,
    platform: PushPlatform,
    deviceName: string | null,
  ): Promise<void> {
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: platform,
      p_device_name: deviceName ?? undefined,
    });
    if (error) {
      throw new Error(
        `Impossible d’enregistrer l’appareil pour les notifications : ${error.message}`,
      );
    }
  },

  /** Stops notifications on this device for the signed-in user. */
  async unregisterPushToken(token: string): Promise<void> {
    const { error } = await supabase.from('push_tokens').delete().eq('token', token);
    if (error) {
      throw new Error(`Impossible de désactiver les notifications : ${error.message}`);
    }
  },

  /** Reads the preferences; a user who never saved any has every category enabled. */
  async fetchPreferences(userId: string): Promise<NotificationPreferences> {
    const { data, error } = await supabase
      .from('notification_preferences')
      .select('friends, outing_invites, outing_updates')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) {
      throw new Error(`Impossible de charger les préférences de notification : ${error.message}`);
    }
    if (!data) return DEFAULT_NOTIFICATION_PREFERENCES;
    return {
      friends: data.friends,
      outingInvites: data.outing_invites,
      outingUpdates: data.outing_updates,
    };
  },

  async savePreferences(userId: string, preferences: NotificationPreferences): Promise<void> {
    const { error } = await supabase.from('notification_preferences').upsert(
      {
        user_id: userId,
        friends: preferences.friends,
        outing_invites: preferences.outingInvites,
        outing_updates: preferences.outingUpdates,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
    if (error) {
      throw new Error(
        `Impossible d’enregistrer les préférences de notification : ${error.message}`,
      );
    }
  },
};
