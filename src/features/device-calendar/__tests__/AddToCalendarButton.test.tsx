import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Platform } from 'react-native';
import * as service from '../services/deviceCalendarService';
import { useDeviceCalendarStore } from '../store/useDeviceCalendarStore';
import { AddToCalendarButton } from '../components/AddToCalendarButton';
import { DeviceCalendarInfo } from '../types';

jest.mock('../services/deviceCalendarService', () => ({
  isDeviceCalendarSupported: jest.fn(() => true),
  getCalendarAccess: jest.fn(),
  requestCalendarAccess: jest.fn(),
  listDeviceCalendars: jest.fn(async () => []),
  addEventToCalendar: jest.fn(),
  writableCalendars: jest.requireActual('../services/deviceCalendarService').writableCalendars,
}));

const mocked = service as jest.Mocked<typeof service>;

const EVENT = {
  title: 'Karting',
  start: new Date(2099, 5, 10, 19),
  end: new Date(2099, 5, 10, 22),
  notes: 'Avec la bande',
};

const calendar = (id: string, extra: Partial<DeviceCalendarInfo> = {}): DeviceCalendarInfo => ({
  id,
  title: id,
  accountName: null,
  color: null,
  isPrimary: false,
  allowsModifications: true,
  ...extra,
});

const press = async (getByTestId: (id: string) => never) => {
  await act(async () => {
    fireEvent.press(getByTestId('btn-add-to-calendar'));
  });
};

describe('AddToCalendarButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mocked.isDeviceCalendarSupported.mockReturnValue(true);
    mocked.getCalendarAccess.mockResolvedValue('granted');
    mocked.listDeviceCalendars.mockImplementation(
      async () => useDeviceCalendarStore.getState().calendars,
    );
    useDeviceCalendarStore.setState({
      access: 'granted',
      calendars: [calendar('Perso', { isPrimary: true })],
      preferredCalendarId: null,
    });
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
  });

  it('is hidden where there is no device calendar (web)', () => {
    mocked.isDeviceCalendarSupported.mockReturnValue(false);
    const { toJSON } = render(<AddToCalendarButton event={EVENT} />);
    expect(toJSON()).toBeNull();
  });

  it('adds the outing and says in which calendar, once', async () => {
    mocked.addEventToCalendar.mockResolvedValue({ calendarId: 'Perso', eventId: 'e1' });
    const { getByTestId } = render(<AddToCalendarButton event={EVENT} />);

    await press(getByTestId as never);

    expect(mocked.addEventToCalendar).toHaveBeenCalledWith(EVENT, null);
    expect(getByTestId('calendar-feedback')).toHaveTextContent(
      /La sortie est dans ton agenda « Perso »\./,
    );
    expect(getByTestId('btn-add-to-calendar')).toBeDisabled();
  });

  it('asks for the permission first and stops when it is refused', async () => {
    useDeviceCalendarStore.setState({ access: 'undetermined', calendars: [] });
    mocked.requestCalendarAccess.mockResolvedValue('denied');
    const { getByTestId } = render(<AddToCalendarButton event={EVENT} />);

    await press(getByTestId as never);

    expect(mocked.requestCalendarAccess).toHaveBeenCalled();
    expect(mocked.addEventToCalendar).not.toHaveBeenCalled();
    expect(getByTestId('calendar-feedback')).toHaveTextContent(/Autorise l’accès à ton agenda/);
  });

  it('reports a failure and lets the person retry', async () => {
    mocked.addEventToCalendar.mockRejectedValue(new Error('no calendar'));
    const { getByTestId } = render(<AddToCalendarButton event={EVENT} />);

    await press(getByTestId as never);

    expect(getByTestId('calendar-feedback')).toHaveTextContent(/Impossible d’ajouter/);
    expect(getByTestId('btn-add-to-calendar')).not.toBeDisabled();
  });

  it('lets the person pick the calendar when there are several, and remembers it', async () => {
    useDeviceCalendarStore.setState({
      calendars: [calendar('Perso', { isPrimary: true }), calendar('Travail')],
    });
    mocked.addEventToCalendar.mockResolvedValue({ calendarId: 'Travail', eventId: 'e2' });
    const { getByTestId } = render(<AddToCalendarButton event={EVENT} />);

    await act(async () => {
      fireEvent.press(getByTestId('calendar-choice-Travail'));
    });
    await press(getByTestId as never);

    expect(useDeviceCalendarStore.getState().preferredCalendarId).toBe('Travail');
    expect(mocked.addEventToCalendar).toHaveBeenCalledWith(EVENT, 'Travail');
  });
});
