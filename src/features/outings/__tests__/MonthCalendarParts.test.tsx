import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { getActiveTheme } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import {
  MonthDayNumber,
  MonthEventDot,
  MonthWeekdaysHeader,
  WEEKDAY_LETTERS,
} from '../components/MonthCalendarParts';
import { outingsToCalendarEvents } from '../utils/calendarUtils';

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
const TODAY = new Date(2026, 11, 5);
const [EVENT] = outingsToCalendarEvents([OUTING]);

const touchable = (onPress = jest.fn()) => ({
  delayPressIn: 0,
  key: 'k',
  style: {},
  onPress,
  disabled: false,
});

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 5, 12));
});
afterEach(() => jest.useRealTimers());

describe('MonthWeekdaysHeader', () => {
  it('affiche les initiales des jours, lundi en premier', () => {
    expect(WEEKDAY_LETTERS).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
    const { getAllByText } = render(<MonthWeekdaysHeader />);
    expect(getAllByText('M')).toHaveLength(2);
    expect(getAllByText('D')).toHaveLength(1);
  });
});

describe('MonthDayNumber', () => {
  it('affiche le numéro du jour', () => {
    const { getByText } = render(
      <MonthDayNumber
        date={new Date(2026, 11, 9)}
        shownMonth={new Date(2026, 11, 1)}
        today={TODAY}
      />,
    );
    expect(getByText('9')).toBeTruthy();
  });

  it('met en évidence aujourd’hui et estompe les jours d’un autre mois', () => {
    const { colors } = getActiveTheme();
    const today = render(
      <MonthDayNumber
        date={new Date(2026, 11, 5)}
        shownMonth={new Date(2026, 11, 1)}
        today={TODAY}
      />,
    );
    expect(today.getByText('5')).toHaveStyle({ color: colors.onPrimary });

    const other = render(
      <MonthDayNumber
        date={new Date(2026, 10, 30)}
        shownMonth={new Date(2026, 11, 1)}
        today={TODAY}
      />,
    );
    expect(other.getByText('30')).toHaveStyle({ color: colors.textMuted });
  });

  it('met en évidence le jour reçu, pas l’heure du système', () => {
    const { colors } = getActiveTheme();
    const { getByText } = render(
      <MonthDayNumber
        date={new Date(2026, 11, 6)}
        shownMonth={new Date(2026, 11, 1)}
        today={new Date(2026, 11, 6)}
      />,
    );
    expect(getByText('6')).toHaveStyle({ color: colors.onPrimary });
  });
});

describe('MonthEventDot', () => {
  it('est un bouton accessible qui ouvre la sortie', () => {
    const onPress = jest.fn();
    const { getByLabelText } = render(
      <MonthEventDot event={EVENT} touchableProps={touchable(onPress)} color="#fff" />,
    );
    fireEvent.press(getByLabelText('Bowling'));
    expect(onPress).toHaveBeenCalled();
  });
});
