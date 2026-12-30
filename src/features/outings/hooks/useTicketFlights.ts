import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from '@/shared/hooks';
import { CreationPart } from '../types/creation';
import { ChoiceChange, FlightPoint, TicketChoices, TicketFlight } from '../types/flight';
import { diffChoices } from '../utils/flightUtils';

export const FLIGHT_DURATION_MS = 560;
const STAGGER_MS = 100;
const MAX_STAGGERED = 6;

type ViewInstance = React.ComponentRef<typeof View>;
type RegisterView = (view: ViewInstance | null) => void;
type CountByPart = Readonly<Record<CreationPart, number>>;

const NOTHING_YET: CountByPart = { who: 0, when: 0, wishes: 0 };

const originKey = (part: CreationPart, id: string): string => `${part}:${id}`;

const measureCentre = (view: ViewInstance): Promise<FlightPoint> =>
  new Promise((resolve) => {
    view.measureInWindow((x, y, width, height) => resolve({ x: x + width / 2, y: y + height / 2 }));
  });

const measureCorner = (view: ViewInstance): Promise<FlightPoint> =>
  new Promise((resolve) => {
    view.measureInWindow((x, y) => resolve({ x, y }));
  });

export interface TicketFlights {
  flights: ReadonlyArray<TicketFlight>;
  /** Goes on the layer the flights are drawn on, which covers the screen. */
  layerRef: React.RefObject<ViewInstance | null>;
  /** Ref of the element a choice is made with. */
  originRef: (part: CreationPart, id: string) => RegisterView;
  /** Ref of a part of the ticket. */
  targetRef: (part: CreationPart) => RegisterView;
  /** The choice is still in the air: the ticket does not hold it yet. */
  isArriving: (part: CreationPart, id: string) => boolean;
  /** Times each part has received or lost something. */
  landings: CountByPart;
  /** Times each part has received something. */
  arrivals: CountByPart;
}

/**
 * Makes each choice fly from what was tapped to its part of the ticket, and back when it is taken
 * back. A choice whose element is not on screen, or made with reduced motion on, lands at once.
 */
export const useTicketFlights = (choices: TicketChoices): TicketFlights => {
  const isReduced = useReducedMotion();
  const [flights, setFlights] = useState<TicketFlight[]>([]);
  const [landings, setLandings] = useState(NOTHING_YET);
  const [arrivals, setArrivals] = useState(NOTHING_YET);
  const layerRef = useRef<ViewInstance>(null);
  const origins = useRef(new Map<string, ViewInstance>());
  const targets = useRef(new Map<CreationPart, ViewInstance>());
  const previousChoices = useRef(choices);
  const lastKey = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const land = (part: CreationPart, isAdded: boolean) => {
    const increment = (counts: CountByPart) => ({ ...counts, [part]: counts[part] + 1 });
    setLandings(increment);
    if (isAdded) setArrivals(increment);
  };

  const finishLater = ({ key, part, isAdded, delayMs }: TicketFlight) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setFlights((current) => current.filter((flight) => flight.key !== key));
      if (isAdded) land(part, true);
    }, delayMs + FLIGHT_DURATION_MS);
    timers.current.add(timer);
  };

  const measurePath = async (
    { key, isAdded }: TicketFlight,
    layer: ViewInstance,
    origin: ViewInstance,
    target: ViewInstance,
  ) => {
    const [corner, tapped, part] = await Promise.all([
      measureCorner(layer),
      measureCentre(origin),
      measureCentre(target),
    ]);
    const [start, end] = (isAdded ? [tapped, part] : [part, tapped]).map(({ x, y }) => ({
      x: x - corner.x,
      y: y - corner.y,
    }));
    setFlights((current) =>
      current.map((flight) =>
        flight.key === key ? { ...flight, path: { from: start, to: end } } : flight,
      ),
    );
  };

  const launch = (changes: ReadonlyArray<ChoiceChange>, layer: ViewInstance) => {
    const launched = changes.flatMap((change) => {
      const origin = origins.current.get(originKey(change.part, change.content.id));
      const target = targets.current.get(change.part);
      if (!origin || !target) return [];
      lastKey.current += 1;
      const flight: TicketFlight = { ...change, key: lastKey.current, delayMs: 0, path: null };
      return [{ flight, origin, target }];
    });
    launched.forEach(({ flight, origin, target }, index) => {
      flight.delayMs = Math.min(index, MAX_STAGGERED) * STAGGER_MS;
      finishLater(flight);
      if (!flight.isAdded) land(flight.part, false);
      void measurePath(flight, layer, origin, target);
    });
    const isReplaced = ({ part, content }: TicketFlight) =>
      changes.some((change) => change.part === part && change.content.id === content.id);
    setFlights((current) => [
      ...current.filter((flight) => !isReplaced(flight)),
      ...launched.map(({ flight }) => flight),
    ]);
  };

  // Before the screen is painted: a choice is never seen on the ticket before it flies there.
  useLayoutEffect(() => {
    const changes = diffChoices(previousChoices.current, choices);
    previousChoices.current = choices;
    if (changes.length > 0 && !isReduced && layerRef.current) launch(changes, layerRef.current);
  });

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  return {
    flights,
    layerRef,
    originRef: (part, id) => (view) => {
      if (view) origins.current.set(originKey(part, id), view);
      else origins.current.delete(originKey(part, id));
    },
    targetRef: (part) => (view) => {
      if (view) targets.current.set(part, view);
      else targets.current.delete(part);
    },
    isArriving: (part, id) =>
      flights.some((flight) => flight.isAdded && flight.part === part && flight.content.id === id),
    landings,
    arrivals,
  };
};
