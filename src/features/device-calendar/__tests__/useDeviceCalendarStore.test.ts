import AsyncStorage from '@react-native-async-storage/async-storage';
import { act } from '@testing-library/react-native';
import * as service from '../services/deviceCalendarService';
import { PREFERRED_CALENDAR_KEY, useDeviceCalendarStore } from '../store/useDeviceCalendarStore';
import { DeviceCalendarInfo } from '../types';

jest.mock('../services/deviceCalendarService', () => ({
  getCalendarAccess: jest.fn(),
  requestCalendarAccess: jest.fn(),
  listDeviceCalendars: jest.fn(),
  writableCalendars: jest.requireActual('../services/deviceCalendarService').writableCalendars,
}));

const mocked = service as jest.Mocked<typeof service>;

const info = (id: string, extra: Partial<DeviceCalendarInfo> = {}): DeviceCalendarInfo => ({
  id,
  title: id,
  accountName: null,
  color: null,
  isPrimary: false,
  allowsModifications: true,
  ...extra,
});

describe('useDeviceCalendarStore', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    useDeviceCalendarStore.setState({
      access: 'unknown',
      calendars: [],
      preferredCalendarId: null,
    });
    mocked.listDeviceCalendars.mockResolvedValue([
      info('ro', { allowsModifications: false }),
      info('perso'),
      info('main', { isPrimary: true }),
    ]);
  });

  it('loads the writable calendars once access is granted', async () => {
    mocked.getCalendarAccess.mockResolvedValue('granted');
    await act(() => useDeviceCalendarStore.getState().refresh());
    const state = useDeviceCalendarStore.getState();
    expect(state.access).toBe('granted');
    expect(state.calendars.map((c) => c.id)).toEqual(['main', 'perso']);
  });

  it('does not read the calendars without access', async () => {
    mocked.getCalendarAccess.mockResolvedValue('denied');
    await act(() => useDeviceCalendarStore.getState().refresh());
    expect(useDeviceCalendarStore.getState().access).toBe('denied');
    expect(mocked.listDeviceCalendars).not.toHaveBeenCalled();
  });

  it('prompts for the permission and returns the result', async () => {
    mocked.requestCalendarAccess.mockResolvedValue('granted');
    let result;
    await act(async () => {
      result = await useDeviceCalendarStore.getState().requestAccess();
    });
    expect(result).toBe('granted');
    expect(useDeviceCalendarStore.getState().calendars).toHaveLength(2);
  });

  it('treats a native failure as a denied access', async () => {
    mocked.requestCalendarAccess.mockRejectedValue(new Error('native'));
    let result;
    await act(async () => {
      result = await useDeviceCalendarStore.getState().requestAccess();
    });
    expect(result).toBe('denied');
    expect(useDeviceCalendarStore.getState().access).toBe('denied');
  });

  it('remembers the chosen calendar and restores it', async () => {
    mocked.getCalendarAccess.mockResolvedValue('granted');
    await act(() => useDeviceCalendarStore.getState().setPreferredCalendar('perso'));
    expect(await AsyncStorage.getItem(PREFERRED_CALENDAR_KEY)).toBe('perso');

    useDeviceCalendarStore.setState({ preferredCalendarId: null });
    await act(() => useDeviceCalendarStore.getState().refresh());
    expect(useDeviceCalendarStore.getState().preferredCalendarId).toBe('perso');
  });

  it('forgets a chosen calendar that no longer exists', async () => {
    mocked.getCalendarAccess.mockResolvedValue('granted');
    await AsyncStorage.setItem(PREFERRED_CALENDAR_KEY, 'deleted');
    await act(() => useDeviceCalendarStore.getState().refresh());
    expect(useDeviceCalendarStore.getState().preferredCalendarId).toBeNull();
  });
});
