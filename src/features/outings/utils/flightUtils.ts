import { CreationPart } from '../types/creation';
import { ChoiceChange, FlightContent, TicketChoices } from '../types/flight';

const PARTS: ReadonlyArray<CreationPart> = ['who', 'when', 'wishes'];

const missingFrom = (
  others: ReadonlyArray<FlightContent>,
  contents: ReadonlyArray<FlightContent>,
): FlightContent[] => contents.filter(({ id }) => !others.some((other) => other.id === id));

const STAGGER_MS = 100;
const MAX_STAGGERED = 6;

/** Wait before the movement of one of several elements chosen at once, by its rank from 0. */
export const staggerDelay = (rank: number): number =>
  Math.min(Math.max(rank, 0), MAX_STAGGERED) * STAGGER_MS;

/** What was chosen and taken back between two states of the ticket. */
export const diffChoices = (before: TicketChoices, after: TicketChoices): ChoiceChange[] =>
  PARTS.flatMap((part) => [
    ...missingFrom(after[part], before[part]).map((content) => ({
      part,
      content,
      isAdded: false,
    })),
    ...missingFrom(before[part], after[part]).map((content) => ({ part, content, isAdded: true })),
  ]);
