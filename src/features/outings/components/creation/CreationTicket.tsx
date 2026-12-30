import React from 'react';
import { UseCreateOutingResult } from '../../hooks/useCreateOuting';
import { TicketFlights } from '../../hooks/useTicketFlights';
import { CreationPart } from '../../types/creation';
import { toTicketPerson } from '../../utils/inviteeUtils';
import { formatMoments } from '../../utils/momentUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { Ticket } from '../ticket/Ticket';
import { TicketPartData } from '../ticket/TicketPart';
import { DayTokens, PeopleTokens, WishTokens } from '../ticket/TicketTokens';

const TO_CHOOSE = 'à choisir';

const NEXT_LABELS: Record<CreationPart, string> = {
  who: 'Choisir quand',
  when: 'Choisir les envies',
  wishes: 'Voir l’invitation',
};

export interface CreationTicketProps {
  creation: UseCreateOutingResult;
  /** Part whose page is on screen. */
  stage: CreationPart;
  flights: TicketFlights;
}

/** The folded ticket, under each page of the creation: it fills up with each choice. */
export const CreationTicket: React.FC<CreationTicketProps> = ({ creation, stage, flights }) => {
  const { invitees, proposals, wishes } = creation;
  const { days, momentsByDay } = proposals;
  const people = invitees.map(toTicketPerson);

  // What is still in the air is announced at once, and drawn when it lands.
  const landedPeople = people.filter(({ id }) => !flights.isArriving('who', id));
  const landedDays = days.filter((day) => !flights.isArriving('when', day));
  const landedWishes = wishes.filter(({ title }) => !flights.isArriving('wishes', title));

  const linkTo = (part: CreationPart) =>
    ({
      isCurrent: stage === part,
      markerPosition: 'top',
      landings: flights.landings[part],
      viewRef: flights.targetRef(part),
      onPress: () => creation.goTo(part),
    }) as const;

  const parts: TicketPartData[] = [
    {
      id: 'who',
      label: 'Avec',
      summary: people.map(({ name }) => name).join(', ') || TO_CHOOSE,
      isFilled: landedPeople.length > 0,
      ...linkTo('who'),
      emptyShape: 'circle',
      content: <PeopleTokens people={landedPeople} />,
    },
    {
      id: 'when',
      label: 'Quand',
      summary:
        days
          .map((day) => `${formatLongDay(day)} (${formatMoments(momentsByDay[day]).toLowerCase()})`)
          .join(', ') || TO_CHOOSE,
      isFilled: landedDays.length > 0,
      ...linkTo('when'),
      emptyShape: 'square',
      content: <DayTokens days={landedDays} momentsByDay={momentsByDay} />,
    },
    {
      id: 'wishes',
      label: 'Envies',
      summary: wishes.map(({ title }) => title).join(', ') || TO_CHOOSE,
      isFilled: landedWishes.length > 0,
      ...linkTo('wishes'),
      emptyShape: 'circle',
      content: <WishTokens wishes={landedWishes} />,
    },
  ];

  return (
    <Ticket
      parts={parts}
      stub={{
        title: NEXT_LABELS[stage],
        icon: 'arrow-forward',
        onPress: creation.next,
        testID: 'btn-creation-next',
      }}
    />
  );
};
