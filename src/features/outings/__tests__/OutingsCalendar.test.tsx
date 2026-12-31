import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { OutingRow } from '@/shared/types';
import { OutingsCalendar } from '../components/OutingsCalendar';

const mockCalendar = jest.fn();
jest.mock('react-native-big-calendar', () => ({
  Calendar: (props: Record<string, unknown>) => {
    mockCalendar(props);
    return null;
  },
}));

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Bowling',
  description: null,
  start_date: '2026-12-05T18:00:00.000Z',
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

const lastProps = () => mockCalendar.mock.calls[mockCalendar.mock.calls.length - 1][0];

const renderCalendar = (props: Partial<React.ComponentProps<typeof OutingsCalendar>> = {}) => {
  const utils = render(<OutingsCalendar outings={[OUTING]} onPressOuting={jest.fn()} {...props} />);
  // The calendar waits for its container to be measured.
  fireEvent(utils.getByTestId('outings-calendar-body'), 'layout', {
    nativeEvent: { layout: { height: 500, width: 300, x: 0, y: 0 } },
  });
  return utils;
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 5, 12));
});
afterEach(() => jest.useRealTimers());

describe('OutingsCalendar', () => {
  it('affiche les sorties datées dans le mois courant, semaine commençant le lundi', () => {
    renderCalendar();
    const props = lastProps();
    expect(props.mode).toBe('month');
    expect(props.weekStartsOn).toBe(1);
    expect(props.height).toBe(420); // compact month grid, even in a taller container
    expect(props.hourRowHeight).toBe(40);
    expect(props.events).toHaveLength(1);
    expect(props.events[0].title).toBe('Bowling');
  });

  it('change de zoom : jour, semaine, mois', () => {
    const { getByTestId } = renderCalendar();
    fireEvent.press(getByTestId('outings-calendar-mode-day'));
    expect(lastProps().mode).toBe('day');
    expect(lastProps().height).toBe(500); // day / week fill the container
    fireEvent.press(getByTestId('outings-calendar-mode-week'));
    expect(lastProps().mode).toBe('week');
    fireEvent.press(getByTestId('outings-calendar-mode-month'));
    expect(lastProps().mode).toBe('month');
  });

  it('navigue entre les périodes et revient à aujourd’hui', () => {
    const { getByTestId } = renderCalendar();
    expect(getByTestId('outings-calendar-title')).toHaveTextContent('Décembre 2026');
    fireEvent.press(getByTestId('outings-calendar-next'));
    expect(getByTestId('outings-calendar-title')).toHaveTextContent('Janvier 2027');
    expect(lastProps().date.getMonth()).toBe(0);
    fireEvent.press(getByTestId('outings-calendar-today'));
    expect(getByTestId('outings-calendar-title')).toHaveTextContent('Décembre 2026');
    expect(lastProps().date).toEqual(new Date(2026, 11, 5));
    fireEvent.press(getByTestId('outings-calendar-prev'));
    expect(getByTestId('outings-calendar-title')).toHaveTextContent('Novembre 2026');
  });

  it('grise « Aujourd’hui » tant que la période affichée contient déjà aujourd’hui', () => {
    const { getByTestId } = renderCalendar();
    expect(getByTestId('outings-calendar-today')).toBeDisabled();

    fireEvent.press(getByTestId('outings-calendar-next'));
    expect(getByTestId('outings-calendar-today')).toBeEnabled();

    fireEvent.press(getByTestId('outings-calendar-today'));
    expect(getByTestId('outings-calendar-today')).toBeDisabled();
  });

  it('suit le zoom : le jour affiché n’est plus aujourd’hui mais le mois si', () => {
    const { getByTestId } = renderCalendar();
    fireEvent.press(getByTestId('outings-calendar-mode-day'));
    fireEvent.press(getByTestId('outings-calendar-next'));
    expect(getByTestId('outings-calendar-today')).toBeEnabled();

    fireEvent.press(getByTestId('outings-calendar-mode-month'));
    expect(getByTestId('outings-calendar-today')).toBeDisabled();
  });

  it('garde les zones de toucher des boutons voisins séparées', () => {
    const { getByTestId } = renderCalendar({ onRefresh: jest.fn() });
    ['prev', 'next', 'refresh'].forEach((name) => {
      const { left, right, top, bottom } = getByTestId(`outings-calendar-${name}`).props.hitSlop;
      expect([left, right]).toEqual([0, 0]);
      expect(top).toBeGreaterThan(0);
      expect(bottom).toBeGreaterThan(0);
    });
  });

  it('ouvre la sortie touchée', () => {
    const onPressOuting = jest.fn();
    renderCalendar({ onPressOuting });
    lastProps().onPressEvent(lastProps().events[0]);
    expect(onPressOuting).toHaveBeenCalledWith(OUTING);
  });

  it('indique qu’aucune sortie n’est planifiée quand il n’y a rien à afficher', () => {
    const empty = renderCalendar({ outings: [] });
    expect(empty.getByTestId('outings-calendar-empty')).toBeTruthy();
    empty.unmount();

    const filled = renderCalendar();
    expect(filled.queryByTestId('outings-calendar-empty')).toBeNull();
  });

  it('explique que les sorties sans date ou annulées ne sont pas dans l’agenda', () => {
    const undated: OutingRow = { ...OUTING, id: 'o2', start_date: null, status: 'draft' };
    const cancelled: OutingRow = { ...OUTING, id: 'o3', status: 'cancelled' };
    const { getByTestId, queryByTestId } = renderCalendar({ outings: [undated, cancelled] });
    expect(queryByTestId('outings-calendar-empty')).toBeNull();
    expect(getByTestId('outings-calendar-hidden')).toHaveTextContent(
      '2 sorties absentes de l’agenda (sans date ou annulées)',
    );
  });

  it('signale le nombre de sorties masquées même quand d’autres sont affichées', () => {
    const undated: OutingRow = { ...OUTING, id: 'o2', start_date: null, status: 'draft' };
    const { getByTestId } = renderCalendar({ outings: [OUTING, undated] });
    expect(getByTestId('outings-calendar-hidden')).toHaveTextContent(
      '1 sortie absente de l’agenda (sans date ou annulée)',
    );
  });

  it('montre un indicateur de chargement à la place des messages, calendrier en place', () => {
    const { getByTestId, queryByTestId } = renderCalendar({ outings: [], loading: true });
    expect(getByTestId('outings-calendar-loader')).toBeTruthy();
    expect(queryByTestId('outings-calendar-empty')).toBeNull();
    expect(mockCalendar).toHaveBeenCalled();
  });

  it('propose de rafraîchir seulement quand l’écran sait le faire', () => {
    const without = renderCalendar();
    expect(without.queryByTestId('outings-calendar-refresh')).toBeNull();
    without.unmount();

    const onRefresh = jest.fn();
    const { getByTestId } = renderCalendar({ onRefresh });
    fireEvent.press(getByTestId('outings-calendar-refresh'));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('désactive le rafraîchissement pendant qu’il tourne', () => {
    const onRefresh = jest.fn();
    const { getByTestId } = renderCalendar({ onRefresh, refreshing: true });
    fireEvent.press(getByTestId('outings-calendar-refresh'));
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('suit le jour courant quand minuit passe pendant que l’app reste ouverte', () => {
    jest.setSystemTime(new Date(2026, 11, 31, 23));
    const { getByTestId } = renderCalendar();
    expect(getByTestId('outings-calendar-title')).toHaveTextContent('Décembre 2026');

    act(() => {
      jest.advanceTimersByTime(2 * 60 * 60 * 1000);
    });

    expect(getByTestId('outings-calendar-title')).toHaveTextContent('Janvier 2027');
  });

  it('ne déplace pas la période quand l’utilisateur regardait une autre date', () => {
    jest.setSystemTime(new Date(2026, 11, 31, 23));
    const { getByTestId } = renderCalendar();
    fireEvent.press(getByTestId('outings-calendar-prev'));
    expect(getByTestId('outings-calendar-title')).toHaveTextContent('Novembre 2026');

    act(() => {
      jest.advanceTimersByTime(2 * 60 * 60 * 1000);
    });

    expect(getByTestId('outings-calendar-title')).toHaveTextContent('Novembre 2026');
  });

  it('toucher n’importe où dans la case d’un jour du mois zoome sur ce jour', () => {
    const { getByTestId } = renderCalendar();
    const day = new Date(2026, 11, 9);
    act(() => lastProps().onPressCell(day));
    expect(lastProps().mode).toBe('day');
    expect(lastProps().date).toEqual(day);
    expect(getByTestId('outings-calendar-title')).toHaveTextContent('Mer. 9 déc. 2026');
  });

  it('toucher une case horaire en vue semaine ne change pas de zoom', () => {
    const { getByTestId } = renderCalendar();
    fireEvent.press(getByTestId('outings-calendar-mode-week'));
    act(() => lastProps().onPressCell(new Date(2026, 11, 9, 14)));
    expect(lastProps().mode).toBe('week');
  });

  it('toucher un jour du mois zoome sur ce jour', () => {
    renderCalendar();
    const day = new Date(2026, 11, 9);
    act(() => lastProps().onPressDateHeader(day));
    expect(lastProps().mode).toBe('day');
    expect(lastProps().date).toEqual(day);
  });
});
