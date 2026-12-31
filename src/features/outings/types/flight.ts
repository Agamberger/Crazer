import { CreationPart, DayMoment, OutingWish, TicketPerson } from './creation';
import { DayKey } from './scheduling';

/** Something chosen for the outing, as it flies to its part of the ticket. */
export type FlightContent =
  | { kind: 'person'; id: string; person: TicketPerson }
  | { kind: 'day'; id: DayKey; moments: ReadonlyArray<DayMoment> }
  | { kind: 'wish'; id: string; wish: OutingWish };

export type TicketChoices = Readonly<Record<CreationPart, ReadonlyArray<FlightContent>>>;

/** A choice made or taken back. */
export interface ChoiceChange {
  part: CreationPart;
  content: FlightContent;
  isAdded: boolean;
}

/** Centre of an element, from the corner of the layer the flights are drawn on. */
export interface FlightPoint {
  x: number;
  y: number;
}

export interface TicketFlight extends ChoiceChange {
  key: number;
  delayMs: number;
  /** `null` until both ends are measured. */
  path: { from: FlightPoint; to: FlightPoint } | null;
}
