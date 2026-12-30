import { CreationPart } from '../types/creation';
import { ChoiceChange, FlightContent, TicketChoices } from '../types/flight';

const PARTS: ReadonlyArray<CreationPart> = ['who', 'when', 'wishes'];

const missingFrom = (
  others: ReadonlyArray<FlightContent>,
  contents: ReadonlyArray<FlightContent>,
): FlightContent[] => contents.filter(({ id }) => !others.some((other) => other.id === id));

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
