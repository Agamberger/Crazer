import React from 'react';
import { ConfirmDialog } from '@/shared/components';
import { OutingRow } from '@/shared/types';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { OptionView, ThreadStep } from '../../types/thread';
import { stepTheme } from '../../utils/liveTicketUtils';
import { categoryOfTheme } from '../../utils/outingPlaceItem';
import { StepHourSheet } from '../live/StepHourSheet';
import { IdeaSheet } from './IdeaSheet';

/** The sheet open over the ticket; the ones about a step keep its id, to follow its updates. */
export type ThreadSheet =
  { kind: 'add-next' } | { kind: 'propose-option' | 'remove-step' | 'step-hour'; stepId: string };

const sheetQuestion = (item: ThreadStep): string =>
  item.kind === 'fixed' ? 'Proposer autre chose' : item.question;

const optionsOf = (item: ThreadStep): ReadonlyArray<OptionView> =>
  item.kind === 'poll' ? item.options : [];

export interface ThreadSheetsProps {
  outing: OutingRow;
  now: Date;
  sheet: ThreadSheet | null;
  thread: UseOutingThreadResult;
  canChooseDay: boolean;
  onClose: () => void;
}

/** The sheet opened from the ticket, one at a time. */
export const ThreadSheets: React.FC<ThreadSheetsProps> = ({
  outing,
  now,
  sheet,
  thread,
  canChooseDay,
  onClose,
}) => {
  const sheetStep =
    sheet && 'stepId' in sheet
      ? thread.steps.find(({ step }) => step.id === sheet.stepId)
      : undefined;

  return (
    <>
      {sheet?.kind === 'add-next' ? (
        <IdeaSheet
          title="Et après ?"
          showSuggestions
          around={thread.places}
          onClose={onClose}
          onSubmit={thread.addNext}
        />
      ) : null}
      {sheet?.kind === 'propose-option' && sheetStep ? (
        <IdeaSheet
          title={sheetQuestion(sheetStep)}
          around={thread.places}
          category={categoryOfTheme(stepTheme(sheetStep))}
          proposed={optionsOf(sheetStep).flatMap(({ place }) => (place ? [place] : []))}
          onClose={onClose}
          onSubmit={(title, placeId) => {
            const known = optionsOf(sheetStep).find(
              ({ option }) => placeId !== null && option.placeId === placeId,
            );
            return known
              ? thread.chooseOption(known.option.id, true)
              : thread.proposeOption(sheetStep.step.id, title, placeId);
          }}
        />
      ) : null}
      {sheet?.kind === 'step-hour' && sheetStep ? (
        <StepHourSheet
          outing={outing}
          steps={thread.steps.map(({ step }) => step)}
          step={sheetStep.step}
          now={now}
          canChooseDay={canChooseDay}
          onClose={onClose}
        />
      ) : null}
      <ConfirmDialog
        visible={sheet?.kind === 'remove-step'}
        title="Retirer cette étape"
        message={`« ${sheetStep?.step.title ?? ''} » et ses propositions seront retirées de la sortie.`}
        confirmLabel="Retirer"
        destructive
        onConfirm={() => {
          onClose();
          if (sheetStep) void thread.removeStep(sheetStep.step.id);
        }}
        onCancel={onClose}
        testID="confirm-remove-step"
      />
    </>
  );
};
