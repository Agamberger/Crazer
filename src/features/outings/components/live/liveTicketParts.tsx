import React from 'react';
import { PresenceGroups } from '../../types/live';
import { ThreadStep } from '../../types/thread';
import { shareOf } from '../../utils/groupTicketUtils';
import { wishIllustration } from '../../utils/illustrationUtils';
import { stepTheme } from '../../utils/liveTicketUtils';
import { stepPhase } from '../../utils/liveUtils';
import { stepTime } from '../../utils/threadUtils';
import { TicketPartData } from '../ticket/TicketPart';
import { TicketPartContent } from '../ticket/TicketPartContent';

export interface LiveTicketPartsInput {
  steps: ReadonlyArray<ThreadStep>;
  presence: PresenceGroups;
  /** Without a date, the hours of the steps mean nothing. */
  hasDate: boolean;
  /** The step on screen. */
  shownId: string | undefined;
  onOpen: (stepId: string) => void;
}

/** One part per step: full once done, filling up with the people there, empty when to come. */
export const liveTicketParts = ({
  steps,
  presence,
  hasDate,
  shownId,
  onOpen,
}: LiveTicketPartsInput): TicketPartData[] => {
  const here = presence.here.length;
  const arrived = shareOf(here, here + presence.onTheWay.length);

  return steps.map((item): TicketPartData => {
    const { step } = item;
    const phase = stepPhase(step);
    const isDone = phase === 'done';
    const isToChoose = item.kind === 'poll' && !isDone;
    const planned = hasDate ? `à venir à ${stepTime(step)}` : `étape ${item.number}`;
    const summary = { done: 'fait', current: 'en cours', upcoming: planned }[phase];
    return {
      id: step.id,
      label: stepTheme(item),
      summary: isToChoose ? `${summary}, lieu à choisir` : summary,
      isFilled: isDone,
      share: { done: 1, current: 0.5 + arrived / 2, upcoming: 0 }[phase],
      isCurrent: step.id === shownId,
      emptyShape: 'circle',
      content: (
        <TicketPartContent
          icon={isDone ? 'checkmark' : wishIllustration(stepTheme(item), true).icon}
          text={isToChoose ? 'où ?' : hasDate ? stepTime(step) : `n°${item.number}`}
          isFilled={isDone}
        />
      ),
      onPress: () => onOpen(step.id),
    };
  });
};
