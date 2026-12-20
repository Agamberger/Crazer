import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import {
  getCalendarAccess,
  listDeviceCalendars,
  requestCalendarAccess,
  writableCalendars,
} from '../services/deviceCalendarService';
import { CalendarAccess, DeviceCalendarInfo } from '../types';

/** AsyncStorage key of the calendar chosen to receive outings (device-local choice). */
export const PREFERRED_CALENDAR_KEY = 'crazer.deviceCalendar.preferredCalendarId';

interface DeviceCalendarState {
  access: CalendarAccess | 'unknown';
  /** Calendars that can receive an outing. */
  calendars: DeviceCalendarInfo[];
  preferredCalendarId: string | null;
  /** Reads the permission (no prompt) and, when granted, the calendars. */
  refresh: () => Promise<void>;
  /** Prompts for the permission; resolves with the resulting access. */
  requestAccess: () => Promise<CalendarAccess>;
  setPreferredCalendar: (calendarId: string) => Promise<void>;
}

const readPreferredId = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(PREFERRED_CALENDAR_KEY);
  } catch {
    return null;
  }
};

export const useDeviceCalendarStore = create<DeviceCalendarState>((set, get) => {
  const applyAccess = async (access: CalendarAccess) => {
    if (access !== 'granted') {
      set({ access, calendars: [] });
      return;
    }
    try {
      const calendars = writableCalendars(await listDeviceCalendars());
      const stored = get().preferredCalendarId ?? (await readPreferredId());
      set({
        access,
        calendars,
        preferredCalendarId: calendars.some((c) => c.id === stored) ? stored : null,
      });
    } catch {
      set({ access, calendars: [] });
    }
  };

  return {
    access: 'unknown',
    calendars: [],
    preferredCalendarId: null,

    refresh: async () => {
      try {
        await applyAccess(await getCalendarAccess());
      } catch {
        set({ access: 'denied', calendars: [] });
      }
    },

    requestAccess: async () => {
      try {
        const access = await requestCalendarAccess();
        await applyAccess(access);
        return access;
      } catch {
        set({ access: 'denied', calendars: [] });
        return 'denied';
      }
    },

    setPreferredCalendar: async (calendarId) => {
      set({ preferredCalendarId: calendarId });
      try {
        await AsyncStorage.setItem(PREFERRED_CALENDAR_KEY, calendarId);
      } catch {
        // The choice only lasts until the app restarts.
      }
    },
  };
});
