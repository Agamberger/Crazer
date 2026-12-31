import { Animated } from 'react-native';
import { TicketPerson } from './creation';

/** An outing being created, as shown by the sending animation. */
export interface Sending {
  /** Friends being invited; nobody when the outing is created without inviting. */
  people: TicketPerson[];
  /** Everything is saved and sent: the tickets may leave. */
  isConfirmed: boolean;
}

/** Times in seconds that the whole animation follows. */
export interface SendingClocks {
  /** From the tap: the ticket is torn off and turns into a fan of small tickets, which waits. */
  intro: Animated.Value;
  /** From the confirmation: the small tickets leave, then the outing is announced as sent. */
  flight: Animated.Value;
}

export interface Point {
  x: number;
  y: number;
}

/** Way of one small ticket, from the fan to a face. */
export interface TicketFlight {
  /** Place in the fan, from its centre. */
  fan: Point & { angle: number };
  /** Place of the face, from the centre of the fan. */
  target: Point;
  spin: number;
  departure: number;
  landing: number;
}

export interface SendingPlan {
  box: { width: number; height: number; scale: number };
  /** Centres of the faces in the box. */
  seats: Point[];
  /** Centre of the fan, from the top of the box. */
  fanY: number;
  /** Centre of the fan, from the bottom of the screen. */
  fanFromBottom: number;
  flights: TicketFlight[];
  /** When the last ticket has landed. */
  landedAt: number;
}
