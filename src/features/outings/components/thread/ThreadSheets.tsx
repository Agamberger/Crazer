import React from 'react';
import { ConfirmDialog } from '@/shared/components';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { OptionView, ThreadStep } from '../../types/thread';
import { stepTheme } from '../../utils/liveTicketUtils';
import { categoryOfTheme } from '../../utils/outingPlaceItem';
import { IdeaSheet } from './IdeaSheet';
import { PlacePicker } from './PlacePicker';

/** The sheet open over the ticket; the ones about a step keep its id, to follow its updates. */
export type ThreadSheet =
  { kind: 'add-next' } | { kind: 'propose-option' | 'pick-place' | 'remove-step'; stepId: string };

const sheetQuestion = (item: ThreadStep): string =>
  item.kind === 'fixed' ? 'Proposer autre chose' : item.question;

const optionsOf = (item: ThreadStep): ReadonlyArray<OptionView> =>
  item.kind === 'poll' ? item.options : [];

export interface ThreadSheetsProps {
  sheet: ThreadSheet | null;
  thread: UseOutingThreadResult;
  onClose: () => void;
}

/** The sheet opened from the ticket, one at a time. */
export const ThreadSheets: React.FC<ThreadSheetsProps> = ({ sheet, thread, onClose }) => {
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
          onClose={onClose}
          onSubmit={(title, placeId) => thread.proposeOption(sheetStep.step.id, title, placeId)}
        />
      ) : null}
      {sheet?.kind === 'pick-place' && sheetStep ? (
        <PlacePicker
          title={sheetQuestion(sheetStep)}
          around={thread.places}
          category={categoryOfTheme(stepTheme(sheetStep))}
          proposed={optionsOf(sheetStep).flatMap(({ place }) => (place ? [place] : []))}
          onClose={onClose}
          onDone={onClose}
          onSubmit={(title, placeId) => {
            const known = optionsOf(sheetStep).find(({ option }) => option.placeId === placeId);
            return known
              ? thread.chooseOption(known.option.id, true)
              : thread.proposeOption(sheetStep.step.id, title, placeId);
          }}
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
