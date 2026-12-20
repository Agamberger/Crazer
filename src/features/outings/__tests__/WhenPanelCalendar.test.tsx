import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as calendar from '@/features/device-calendar/services/deviceCalendarService';
import { useDeviceCalendarStore } from '@/features/device-calendar';
import { OutingRow } from '@/shared/types';
import { WhenPanel, WhenPanelProps } from '../components/hub/WhenPanel';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { DayRecap, OutingScheduling } from '../types/scheduling';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/device-calendar/services/deviceCalendarService', () => ({
  isDeviceCalendarSupported: jest.fn(() => true),
  getCalendarAccess: jest.fn(),
  requestCalendarAccess: jest.fn(),
  listDeviceCalendars: jest.fn(),
  fetchDeviceEvents: jest.fn(),
  addEventToCalendar: jest.fn(),
  writableCalendars: jest.requireActual('@/features/device-calendar/services/deviceCalendarService')
    .writableCalendars,
}));

const mocked = calendar as jest.Mocked<typeof calendar>;

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Glouglou',
  description: 'Chez Paul',
  start_date: null,
  created_by: 'alice',
  status: 'draft',
  cover_image: null,
  outing_type: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

const DAY_1 = '2099-06-10';
const DAY_2 = '2099-06-11';

const SCHEDULING: OutingScheduling = {
  days: [DAY_1, DAY_2],
  availabilities: [],
  members: [
    {
      userId: 'alice',
      displayName: 'ALICE',
      avatarUrl: null,
      status: 'accepted',
      isOrganizer: true,
    },
  ],
};

/** Waits for the calendar to be read: the shortcut is disabled until then. */
const pressApply = async (utils: ReturnType<typeof render>) => {
  await waitFor(() => expect(utils.getByTestId('btn-calendar-apply')).not.toBeDisabled());
  await act(async () => {
    fireEvent.press(utils.getByTestId('btn-calendar-apply'));
  });
};

const renderPanel = (overrides: Partial<WhenPanelProps> = {}) =>
  render(
    <WhenPanel
      visible
      onClose={jest.fn()}
      outing={OUTING}
      scheduling={SCHEDULING}
      recaps={[]}
      pendingCount={0}
      userId="alice"
      isOrganizer
      {...overrides}
    />,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mocked.isDeviceCalendarSupported.mockReturnValue(true);
  mocked.getCalendarAccess.mockResolvedValue('granted');
  mocked.requestCalendarAccess.mockResolvedValue('granted');
  mocked.listDeviceCalendars.mockResolvedValue([
    {
      id: 'main',
      title: 'Perso',
      accountName: null,
      color: null,
      isPrimary: true,
      allowsModifications: true,
    },
  ]);
  useDeviceCalendarStore.setState({ access: 'unknown', calendars: [], preferredCalendarId: null });
  useOutingSchedulingStore.setState({ isSubmitting: false });
});

describe('WhenPanel and the device calendar', () => {
  it('fills my slots with the free time of my calendar, to be saved', async () => {
    mocked.fetchDeviceEvents.mockResolvedValue([
      {
        id: 'e1',
        calendarId: 'main',
        title: 'Dîner',
        start: new Date(2099, 5, 10, 18),
        end: new Date(2099, 5, 10, 20),
        allDay: false,
        isBusy: true,
      },
    ]);
    const utils = renderPanel();
    const { getByTestId } = utils;
    await pressApply(utils);

    expect(getByTestId(`my-slot-${DAY_1}-start`)).toHaveTextContent(/20h/);
    expect(getByTestId(`my-slot-${DAY_1}-end`)).toHaveTextContent(/23h/);
    expect(getByTestId(`my-slot-${DAY_2}-start`)).toHaveTextContent(/18h/);
    expect(getByTestId('when-feedback')).toHaveTextContent(/suivent ton agenda/);
    expect(getByTestId('btn-when-save')).not.toBeDisabled();
  });

  it('removes my availability on a day that my calendar leaves no room for', async () => {
    mocked.fetchDeviceEvents.mockResolvedValue([
      {
        id: 'e1',
        calendarId: 'main',
        title: 'Mariage',
        start: new Date(2099, 5, 10, 8),
        end: new Date(2099, 5, 10, 23),
        allDay: false,
        isBusy: true,
      },
    ]);
    const utils = renderPanel({
      scheduling: {
        ...SCHEDULING,
        availabilities: [{ userId: 'alice', day: DAY_1, start: '18:00', end: '23:00' }],
      },
    });
    const { queryByTestId } = utils;
    await pressApply(utils);

    expect(queryByTestId(`my-slot-${DAY_1}-start`)).toBeNull();
    expect(queryByTestId(`my-slot-${DAY_2}-start`)).not.toBeNull();
  });

  it('offers to add the chosen date to the calendar, until the end of its common slot', async () => {
    mocked.addEventToCalendar.mockResolvedValue({ calendarId: 'main', eventId: 'x' });
    const start = new Date(2099, 5, 10, 19, 0);
    const recaps: DayRecap[] = [
      { day: DAY_1, availableMembers: [], commonSlot: { start: '19:00', end: '22:30' } },
    ];
    const { getByTestId, queryByTestId } = renderPanel({
      outing: { ...OUTING, start_date: start.toISOString(), status: 'planned' },
      recaps,
    });
    expect(queryByTestId('calendar-assistant')).toBeNull();

    await act(async () => {
      fireEvent.press(getByTestId('btn-add-to-calendar'));
    });

    await waitFor(() =>
      expect(mocked.addEventToCalendar).toHaveBeenCalledWith(
        {
          title: 'Glouglou',
          start,
          end: new Date(2099, 5, 10, 22, 30),
          notes: 'Chez Paul',
        },
        null,
      ),
    );
  });

  it('does not offer the calendar to someone who cannot give slots', () => {
    const { queryByTestId } = renderPanel({ userId: 'stranger', isOrganizer: false });
    expect(queryByTestId('calendar-assistant')).toBeNull();
    expect(queryByTestId('calendar-connect')).toBeNull();
  });
});
