import React from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { FLIGHT_DURATION_MS, TicketFlights, useTicketFlights } from '../hooks/useTicketFlights';
import { FlightContent, TicketChoices } from '../types/flight';

const person = (id: string): FlightContent => ({
  kind: 'person',
  id,
  person: { id, name: id, avatarUrl: null },
});
const withPeople = (...ids: string[]): TicketChoices => ({
  who: ids.map(person),
  when: [],
  wishes: [],
});
const viewAt = (x: number, y: number) =>
  ({
    measureInWindow: (callback: (x: number, y: number, w: number, h: number) => void) =>
      callback(x, y, 20, 20),
  }) as unknown as React.ComponentRef<typeof View>;

describe('useTicketFlights', () => {
  let latest: TicketFlights;
  const Probe: React.FC<{ choices: TicketChoices }> = ({ choices }) => {
    latest = useTicketFlights(choices);
    return null;
  };

  const start = async (choices: TicketChoices) => {
    const page = render(<Probe choices={choices} />);
    await act(async () => undefined);
    latest.layerRef.current = viewAt(0, 10);
    latest.targetRef('who')(viewAt(50, 700));
    latest.originRef('who', 'bob')(viewAt(100, 200));
    latest.originRef('who', 'ines')(viewAt(200, 200));
    return async (next: TicketChoices) => {
      page.rerender(<Probe choices={next} />);
      await act(async () => undefined);
    };
  };

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('flies from what was tapped to the ticket, which holds it once landed', async () => {
    const choose = await start(withPeople());
    await choose(withPeople('bob'));
    expect(latest.isArriving('who', 'bob')).toBe(true);
    expect(latest.flights[0].path).toEqual({ from: { x: 110, y: 200 }, to: { x: 60, y: 700 } });
    expect(latest.arrivals.who).toBe(0);

    act(() => jest.advanceTimersByTime(FLIGHT_DURATION_MS));
    expect(latest.isArriving('who', 'bob')).toBe(false);
    expect(latest.flights).toEqual([]);
    expect(latest.arrivals.who).toBe(1);
  });

  it('several choices leave one after the other', async () => {
    const choose = await start(withPeople());
    await choose(withPeople('bob', 'ines'));
    expect(latest.flights.map(({ delayMs }) => delayMs)).toEqual([0, 100]);
  });

  it('comes back when it is taken back, even on its way', async () => {
    const choose = await start(withPeople());
    await choose(withPeople('bob'));
    await choose(withPeople());
    expect(latest.flights).toHaveLength(1);
    expect(latest.flights[0]).toMatchObject({ isAdded: false, path: { to: { x: 110, y: 200 } } });
    expect(latest.landings.who).toBe(1);
    act(() => jest.advanceTimersByTime(FLIGHT_DURATION_MS));
    expect(latest.flights).toEqual([]);
  });

  it('lands at once what is not on screen, or with reduced motion', async () => {
    const choose = await start(withPeople());
    await choose(withPeople('someone-else'));
    expect(latest.isArriving('who', 'someone-else')).toBe(false);

    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const chooseCalmly = await start(withPeople());
    await chooseCalmly(withPeople('bob'));
    expect(latest.flights).toEqual([]);
  });
});
