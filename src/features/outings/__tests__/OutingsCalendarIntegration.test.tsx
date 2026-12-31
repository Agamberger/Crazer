import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { OutingRow } from '@/shared/types';
import { OutingsCalendar } from '../components/OutingsCalendar';

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Bowling',
  description: null,
  start_date: new Date(2026, 11, 5, 18).toISOString(),
  created_by: 'alice',
  status: 'planned',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: 'one_day',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

const LAYOUT = { nativeEvent: { layout: { height: 500, width: 350, x: 0, y: 0 } } };

type RenderedCalendar = ReturnType<typeof render>;

/** The library draws its events once its own views have been measured. */
const measureCalendar = ({ UNSAFE_root }: RenderedCalendar) => {
  const measurable = UNSAFE_root.findAll((node) => typeof node.props.onLayout === 'function');
  act(() => {
    measurable.forEach((node) => node.props.onLayout(LAYOUT));
  });
};

const renderCalendar = (outings: OutingRow[] = [OUTING], onPressOuting = jest.fn()) => {
  const utils = render(<OutingsCalendar outings={outings} onPressOuting={onPressOuting} />);
  fireEvent(utils.getByTestId('outings-calendar-body'), 'layout', LAYOUT);
  measureCalendar(utils);
  return utils;
};

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 5, 12));
});
afterEach(() => jest.useRealTimers());

describe('OutingsCalendar with the real calendar library', () => {
  it('dessine la sortie dans le mois, puis dans la semaine, et l’ouvre au toucher', () => {
    const onPressOuting = jest.fn();
    const utils = renderCalendar([OUTING], onPressOuting);
    const { getAllByLabelText, getByTestId } = utils;

    expect(getAllByLabelText('Bowling')).toHaveLength(1);

    fireEvent.press(getByTestId('outings-calendar-mode-week'));
    measureCalendar(utils);
    const blocks = getAllByLabelText('Bowling');
    expect(blocks).toHaveLength(1);

    fireEvent.press(blocks[0]);
    expect(onPressOuting).toHaveBeenCalledWith(OUTING);
  });

  it('affiche la sortie une seule fois même quand elle commence tard le soir', () => {
    const lateOuting: OutingRow = {
      ...OUTING,
      start_date: new Date(2026, 11, 5, 23).toISOString(),
    };
    const { getAllByLabelText } = renderCalendar([lateOuting]);
    expect(getAllByLabelText('Bowling')).toHaveLength(1);
  });
});
