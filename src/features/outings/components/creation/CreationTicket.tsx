import React from 'react';
import { UseCreateOutingResult } from '../../hooks/useCreateOuting';
import { toTicketPerson } from '../../utils/inviteeUtils';
import { formatMoments } from '../../utils/momentUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { Ticket } from '../ticket/Ticket';
import { TicketPartData } from '../ticket/TicketPart';
import { DayTokens, PeopleTokens, WishTokens } from '../ticket/TicketTokens';

const TO_CHOOSE = 'à choisir';

export interface CreationTicketProps {
  creation: UseCreateOutingResult;
  /** Leads to « Quand ? », in the middle of the first step. */
  onOpenWhen: () => void;
}

/** The folded ticket of the two steps: it fills up with each choice. */
export const CreationTicket: React.FC<CreationTicketProps> = ({ creation, onOpenWhen }) => {
  const { stage, invitees, proposals, wishes } = creation;
  const { days, momentsByDay } = proposals;
  const people = invitees.map(toTicketPerson);

  const parts: TicketPartData[] = [
    {
      id: 'who',
      label: 'Avec',
      summary: people.map(({ name }) => name).join(', ') || TO_CHOOSE,
      isFilled: people.length > 0,
      isCurrent: stage === 'whoWhen',
      emptyShape: 'circle',
      content: <PeopleTokens people={people} />,
      onPress: () => creation.goTo('whoWhen'),
    },
    {
      id: 'when',
      label: 'Quand',
      summary:
        days
          .map((day) => `${formatLongDay(day)} (${formatMoments(momentsByDay[day]).toLowerCase()})`)
          .join(', ') || TO_CHOOSE,
      isFilled: days.length > 0,
      isCurrent: stage === 'whoWhen',
      emptyShape: 'square',
      content: <DayTokens days={days} momentsByDay={momentsByDay} />,
      onPress: onOpenWhen,
    },
    {
      id: 'wishes',
      label: 'Envies',
      summary: wishes.map(({ title }) => title).join(', ') || TO_CHOOSE,
      isFilled: wishes.length > 0,
      isCurrent: stage === 'wishes',
      emptyShape: 'circle',
      content: <WishTokens wishes={wishes} />,
      onPress: () => creation.goTo('wishes'),
    },
  ];

  return (
    <Ticket
      parts={parts}
      stub={{
        title: stage === 'wishes' && people.length > 0 ? 'Voir l’invitation' : 'Continuer',
        icon: 'arrow-forward',
        onPress: creation.next,
        testID: 'btn-creation-next',
      }}
    />
  );
};
