import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as service from '../services/deviceCalendarService';
import { useDeviceCalendarStore } from '../store/useDeviceCalendarStore';
import { CalendarAssistant } from '../components/CalendarAssistant';
import { DeviceEvent } from '../types';

jest.mock('../services/deviceCalendarService', () => ({
  getCalendarAccess: jest.fn(),
  requestCalendarAccess: jest.fn(),
  listDeviceCalendars: jest.fn(async () => []),
  fetchDeviceEvents: jest.fn(),
  writableCalendars: jest.requireActual('../services/deviceCalendarService').writableCalendars,
}));

const mocked = service as jest.Mocked<typeof service>;

const DAY_1 = '2099-06-10';
const DAY_2 = '2099-06-11';

const event = (title: string, day: number, from: number, to: number): DeviceEvent => ({
  id: `${title}-${day}`,
  calendarId: 'cal',
  title,
  start: new Date(2099, 5, day, from),
  end: new Date(2099, 5, day, to),
  allDay: false,
  isBusy: true,
});

describe('CalendarAssistant', () => {
  const onApply = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    useDeviceCalendarStore.setState({
      access: 'unknown',
      calendars: [],
      preferredCalendarId: null,
    });
  });

  it('renders nothing where the device calendar is unsupported (web)', async () => {
    mocked.getCalendarAccess.mockResolvedValue('unsupported');
    const { toJSON } = render(<CalendarAssistant days={[DAY_1]} onApply={onApply} />);
    await waitFor(() => expect(mocked.getCalendarAccess).toHaveBeenCalled());
    expect(toJSON()).toBeNull();
  });

  it('asks the person to connect their calendar, then reads it once allowed', async () => {
    mocked.getCalendarAccess.mockResolvedValue('undetermined');
    mocked.requestCalendarAccess.mockResolvedValue('granted');
    mocked.fetchDeviceEvents.mockResolvedValue([]);
    const { findByTestId, getByTestId } = render(
      <CalendarAssistant days={[DAY_1]} onApply={onApply} />,
    );

    fireEvent.press(await findByTestId('btn-calendar-connect'));

    expect(await findByTestId('calendar-assistant')).toBeTruthy();
    expect(getByTestId(`calendar-slot-${DAY_1}`)).toHaveTextContent('Libre de 18h à 23h');
  });

  it('points to the settings when the access was refused', async () => {
    mocked.getCalendarAccess.mockResolvedValue('denied');
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const { findByTestId } = render(<CalendarAssistant days={[DAY_1]} onApply={onApply} />);

    fireEvent.press(await findByTestId('btn-calendar-settings'));

    expect(openSettings).toHaveBeenCalled();
  });

  describe('with access', () => {
    beforeEach(() => {
      mocked.getCalendarAccess.mockResolvedValue('granted');
      mocked.fetchDeviceEvents.mockResolvedValue([
        event('Dîner chez Paul', 10, 18, 23),
        event('Sport', 11, 12, 13),
      ]);
    });

    it('lists what is planned, the free slot and the best day', async () => {
      const { findByTestId, getByTestId, getByText, queryByTestId } = render(
        <CalendarAssistant days={[DAY_1, DAY_2]} onApply={onApply} />,
      );

      await waitFor(() =>
        expect(getByTestId(`calendar-slot-${DAY_2}`)).toHaveTextContent('Libre de 18h à 23h'),
      );
      expect(getByText('18h – 23h · Dîner chez Paul')).toBeTruthy();
      expect(getByText('12h – 13h · Sport')).toBeTruthy();
      expect(getByTestId(`calendar-slot-${DAY_1}`)).toHaveTextContent('Libre de 8h à 13h');
      expect(await findByTestId(`calendar-best-${DAY_2}`)).toBeTruthy();
      expect(queryByTestId(`calendar-best-${DAY_1}`)).toBeNull();
      expect(mocked.fetchDeviceEvents).toHaveBeenCalledWith(
        new Date(2099, 5, 10),
        new Date(2099, 5, 12),
      );
    });

    it('applies the suggested slots, and no slot for a day that is full', async () => {
      mocked.fetchDeviceEvents.mockResolvedValue([event('Mariage', 10, 8, 23)]);
      const { findByTestId } = render(
        <CalendarAssistant days={[DAY_1, DAY_2]} onApply={onApply} />,
      );
      await waitFor(async () => expect(await findByTestId(`calendar-slot-${DAY_2}`)).toBeTruthy());

      fireEvent.press(await findByTestId('btn-calendar-apply'));

      expect(onApply).toHaveBeenCalledWith({
        [DAY_1]: null,
        [DAY_2]: { start: '18:00', end: '23:00' },
      });
    });

    it('reports an unreadable calendar and blocks the shortcut', async () => {
      mocked.fetchDeviceEvents.mockRejectedValue(new Error('native'));
      const { findByText, getByTestId } = render(
        <CalendarAssistant days={[DAY_1]} onApply={onApply} />,
      );
      expect(await findByText('Impossible de lire ton agenda pour le moment.')).toBeTruthy();
      expect(getByTestId('btn-calendar-apply')).toBeDisabled();
    });
  });
});
