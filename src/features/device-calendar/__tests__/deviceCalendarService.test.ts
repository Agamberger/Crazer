import { Platform } from 'react-native';
import * as Calendar from 'expo-calendar';
import {
  addEventToCalendar,
  fetchDeviceEvents,
  getCalendarAccess,
  listDeviceCalendars,
  requestCalendarAccess,
  writableCalendars,
} from '../services/deviceCalendarService';

jest.mock('expo-calendar', () => ({
  Availability: { FREE: 'free', BUSY: 'busy' },
  EntityTypes: { EVENT: 'event' },
  getCalendarPermissions: jest.fn(),
  requestCalendarPermissions: jest.fn(),
  getCalendars: jest.fn(),
  listEvents: jest.fn(),
  ExpoCalendar: { get: jest.fn() },
}));

const cal = Calendar as jest.Mocked<typeof Calendar>;

const setPlatform = (os: string) =>
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });

const calendar = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Calendar ${id}`,
  color: '#fff',
  allowsModifications: true,
  isPrimary: false,
  isVisible: true,
  source: { name: 'Gmail' },
  ...extra,
});

describe('deviceCalendarService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPlatform('ios');
  });

  afterAll(() => setPlatform('ios'));

  describe('access', () => {
    it('maps the permission response', async () => {
      cal.getCalendarPermissions.mockResolvedValue({ granted: true, status: 'granted' } as never);
      expect(await getCalendarAccess()).toBe('granted');
      cal.getCalendarPermissions.mockResolvedValue({ granted: false, status: 'denied' } as never);
      expect(await getCalendarAccess()).toBe('denied');
      cal.requestCalendarPermissions.mockResolvedValue({
        granted: false,
        status: 'undetermined',
      } as never);
      expect(await requestCalendarAccess()).toBe('undetermined');
    });

    it('is unsupported on web and never touches the native module', async () => {
      setPlatform('web');
      expect(await getCalendarAccess()).toBe('unsupported');
      expect(await requestCalendarAccess()).toBe('unsupported');
      expect(cal.getCalendarPermissions).not.toHaveBeenCalled();
    });
  });

  describe('calendars', () => {
    it('lists the visible calendars with their account', async () => {
      cal.getCalendars.mockResolvedValue([
        calendar('a', { isPrimary: true }),
        calendar('b', { isVisible: false }),
      ] as never);
      expect(await listDeviceCalendars()).toEqual([
        {
          id: 'a',
          title: 'Calendar a',
          accountName: 'Gmail',
          color: '#fff',
          isPrimary: true,
          allowsModifications: true,
        },
      ]);
    });

    it('keeps writable calendars, primary first', () => {
      const base = { title: '', accountName: null, color: null };
      const result = writableCalendars([
        { ...base, id: 'ro', isPrimary: false, allowsModifications: false },
        { ...base, id: 'other', isPrimary: false, allowsModifications: true },
        { ...base, id: 'main', isPrimary: true, allowsModifications: true },
      ]);
      expect(result.map((c) => c.id)).toEqual(['main', 'other']);
    });
  });

  describe('fetchDeviceEvents', () => {
    it('reads the events of every visible calendar and flags the free ones', async () => {
      cal.getCalendars.mockResolvedValue([calendar('a'), calendar('b')] as never);
      cal.listEvents.mockResolvedValue([
        {
          id: '1',
          calendarId: 'a',
          title: 'Dîner',
          startDate: '2026-12-19T19:00:00.000Z',
          endDate: '2026-12-19T21:00:00.000Z',
          allDay: false,
          availability: 'busy',
        },
        {
          id: '2',
          calendarId: 'b',
          title: 'Rappel',
          startDate: new Date('2026-12-19T10:00:00.000Z'),
          endDate: new Date('2026-12-19T11:00:00.000Z'),
          allDay: false,
          availability: 'free',
        },
      ] as never);
      const start = new Date(2026, 11, 19);
      const end = new Date(2026, 11, 20);

      const events = await fetchDeviceEvents(start, end);

      expect(cal.listEvents).toHaveBeenCalledWith(['a', 'b'], start, end);
      expect(events.map((e) => [e.id, e.isBusy])).toEqual([
        ['1', true],
        ['2', false],
      ]);
      expect(events[0].start).toEqual(new Date('2026-12-19T19:00:00.000Z'));
    });

    it('does not query events when there is no calendar', async () => {
      cal.getCalendars.mockResolvedValue([]);
      expect(await fetchDeviceEvents(new Date(), new Date())).toEqual([]);
      expect(cal.listEvents).not.toHaveBeenCalled();
    });
  });

  describe('addEventToCalendar', () => {
    const newEvent = {
      title: 'Karting',
      start: new Date(2026, 11, 19, 19),
      end: new Date(2026, 11, 19, 22),
      notes: 'Avec la bande',
    };
    const createEvent = jest.fn();

    beforeEach(() => {
      createEvent.mockResolvedValue({ id: 'evt-1' });
      cal.ExpoCalendar.get = jest.fn().mockResolvedValue({ createEvent });
      cal.getCalendars.mockResolvedValue([
        calendar('ro', { allowsModifications: false }),
        calendar('main', { isPrimary: true }),
        calendar('perso'),
      ] as never);
    });

    it('uses the calendar chosen by the user', async () => {
      const result = await addEventToCalendar(newEvent, 'perso');
      expect(cal.ExpoCalendar.get).toHaveBeenCalledWith('perso');
      expect(result).toEqual({ calendarId: 'perso', eventId: 'evt-1' });
      expect(createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Karting',
          startDate: newEvent.start,
          endDate: newEvent.end,
          notes: 'Avec la bande',
        }),
      );
    });

    it('falls back to the primary writable calendar', async () => {
      expect((await addEventToCalendar(newEvent, 'deleted')).calendarId).toBe('main');
      expect((await addEventToCalendar(newEvent, null)).calendarId).toBe('main');
    });

    it('fails when the device has no writable calendar', async () => {
      cal.getCalendars.mockResolvedValue([calendar('ro', { allowsModifications: false })] as never);
      await expect(addEventToCalendar(newEvent, null)).rejects.toThrow('No writable calendar');
      expect(createEvent).not.toHaveBeenCalled();
    });
  });
});
