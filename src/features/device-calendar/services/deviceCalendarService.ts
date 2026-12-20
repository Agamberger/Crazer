import { Platform } from 'react-native';
import * as Calendar from 'expo-calendar';
import { CalendarAccess, DeviceCalendarInfo, DeviceEvent, NewCalendarEvent } from '../types';

/** Calendar access only exists in the native apps. */
export const isDeviceCalendarSupported = (): boolean =>
  Platform.OS === 'ios' || Platform.OS === 'android';

const toAccess = (response: Calendar.PermissionResponse): CalendarAccess => {
  if (response.granted) return 'granted';
  return response.status === 'undetermined' ? 'undetermined' : 'denied';
};

/** Current calendar permission of this device, without prompting. */
export async function getCalendarAccess(): Promise<CalendarAccess> {
  if (!isDeviceCalendarSupported()) return 'unsupported';
  return toAccess(await Calendar.getCalendarPermissions());
}

/** Asks for the calendar permission (read and write). */
export async function requestCalendarAccess(): Promise<CalendarAccess> {
  if (!isDeviceCalendarSupported()) return 'unsupported';
  return toAccess(await Calendar.requestCalendarPermissions());
}

const toCalendarInfo = (calendar: Calendar.ExpoCalendar): DeviceCalendarInfo => ({
  id: calendar.id,
  title: calendar.title,
  accountName: calendar.source?.name ?? null,
  color: calendar.color ?? null,
  isPrimary: calendar.isPrimary === true,
  allowsModifications: calendar.allowsModifications,
});

/** Calendars of the device that are shown in the system calendar app. */
export async function listDeviceCalendars(): Promise<DeviceCalendarInfo[]> {
  const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  return calendars.filter((c) => c.isVisible !== false).map(toCalendarInfo);
}

/** Calendars an outing can be added to: writable ones, the primary calendars first. */
export const writableCalendars = (calendars: ReadonlyArray<DeviceCalendarInfo>) =>
  calendars
    .filter((c) => c.allowsModifications)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));

/** Events of every visible calendar between `start` and `end`. */
export async function fetchDeviceEvents(start: Date, end: Date): Promise<DeviceEvent[]> {
  const calendars = await listDeviceCalendars();
  if (calendars.length === 0) return [];
  const events = await Calendar.listEvents(
    calendars.map((c) => c.id),
    start,
    end,
  );
  return events.map((event) => ({
    id: event.id,
    calendarId: event.calendarId,
    title: event.title,
    start: new Date(event.startDate),
    end: new Date(event.endDate),
    allDay: event.allDay,
    isBusy: event.availability !== Calendar.Availability.FREE,
  }));
}

/**
 * Adds an outing to a device calendar.
 * @param event what to add.
 * @param preferredCalendarId calendar chosen by the user, when it still exists and is writable.
 * @returns the calendar used and the id of the new event.
 * @throws when the device has no writable calendar.
 */
export async function addEventToCalendar(
  event: NewCalendarEvent,
  preferredCalendarId: string | null,
): Promise<{ calendarId: string; eventId: string }> {
  const calendars = writableCalendars(await listDeviceCalendars());
  const target = calendars.find((c) => c.id === preferredCalendarId) ?? calendars[0];
  if (!target) throw new Error('No writable calendar on this device');

  const calendar = await Calendar.ExpoCalendar.get(target.id);
  const created = await calendar.createEvent({
    title: event.title,
    startDate: event.start,
    endDate: event.end,
    notes: event.notes,
    location: event.location,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return { calendarId: target.id, eventId: created.id };
}
