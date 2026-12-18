import { useEffect, useState } from 'react';
import { addEventToCalendar } from '../services/deviceCalendarService';
import { useDeviceCalendarStore } from '../store/useDeviceCalendarStore';
import { CalendarAccess, DeviceCalendarInfo, NewCalendarEvent } from '../types';

export interface AddToCalendarResult {
  status: 'added' | 'denied' | 'failed';
  /** Title of the calendar that received the event (`added` only). */
  calendarTitle?: string;
}

export interface UseAddToCalendarResult {
  access: CalendarAccess | 'unknown';
  /** Calendars the event can go to (several = the person can pick one). */
  calendars: DeviceCalendarInfo[];
  /** Calendar that will receive the event. */
  selectedCalendarId: string | null;
  selectCalendar: (calendarId: string) => void;
  isAdding: boolean;
  /** Asks for the permission when needed, then adds the event. */
  add: (event: NewCalendarEvent) => Promise<AddToCalendarResult>;
}

/** Adds an outing to the device calendar; the caller shows the result (a toast would hide under a modal). */
export const useAddToCalendar = (): UseAddToCalendarResult => {
  const access = useDeviceCalendarStore((state) => state.access);
  const calendars = useDeviceCalendarStore((state) => state.calendars);
  const preferredCalendarId = useDeviceCalendarStore((state) => state.preferredCalendarId);
  const refresh = useDeviceCalendarStore((state) => state.refresh);
  const requestAccess = useDeviceCalendarStore((state) => state.requestAccess);
  const setPreferredCalendar = useDeviceCalendarStore((state) => state.setPreferredCalendar);
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = async (event: NewCalendarEvent): Promise<AddToCalendarResult> => {
    setIsAdding(true);
    try {
      if (access !== 'granted' && (await requestAccess()) !== 'granted') {
        return { status: 'denied' };
      }
      const { calendarId } = await addEventToCalendar(
        event,
        useDeviceCalendarStore.getState().preferredCalendarId,
      );
      const used = useDeviceCalendarStore.getState().calendars.find((c) => c.id === calendarId);
      return { status: 'added', calendarTitle: used?.title };
    } catch {
      return { status: 'failed' };
    } finally {
      setIsAdding(false);
    }
  };

  return {
    access,
    calendars,
    selectedCalendarId: preferredCalendarId ?? calendars[0]?.id ?? null,
    selectCalendar: (calendarId) => void setPreferredCalendar(calendarId),
    isAdding,
    add,
  };
};
