import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { getActiveTheme } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { TimelineEvent } from '../components/TimelineEvent';
import { outingsToCalendarEvents } from '../utils/calendarUtils';
import { outingStatusTextColor } from '../utils/outingStatusColors';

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
const [EVENT] = outingsToCalendarEvents([OUTING]);

const touchable = (onPress = jest.fn()) => ({
  delayPressIn: 0,
  key: 'k',
  style: {},
  onPress,
  disabled: false,
});

describe('TimelineEvent', () => {
  it('affiche l’horaire en vue jour seulement', () => {
    const day = render(<TimelineEvent event={EVENT} touchableProps={touchable()} showTime />);
    expect(day.getByText('Bowling')).toBeTruthy();
    expect(day.getByText(/ – /)).toBeTruthy();

    const week = render(
      <TimelineEvent event={EVENT} touchableProps={touchable()} showTime={false} />,
    );
    expect(week.queryByText(/ – /)).toBeNull();
  });

  it('transmet l’appui', () => {
    const onPress = jest.fn();
    const { getByLabelText } = render(
      <TimelineEvent event={EVENT} touchableProps={touchable(onPress)} showTime={false} />,
    );
    fireEvent.press(getByLabelText('Bowling'));
    expect(onPress).toHaveBeenCalled();
  });

  it('écrit le titre dans la couleur lisible sur le statut de la sortie', () => {
    const { colors } = getActiveTheme();
    const [doneEvent] = outingsToCalendarEvents([{ ...OUTING, status: 'done' }]);
    const { getByText } = render(
      <TimelineEvent event={doneEvent} touchableProps={touchable()} showTime={false} />,
    );
    expect(getByText('Bowling')).toHaveStyle({ color: outingStatusTextColor('done', colors) });
  });
});
