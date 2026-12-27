import React from 'react';
import { ConfirmDialog } from '@/shared/components';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { DayRecap } from '../../types/scheduling';
import { ThreadStep } from '../../types/thread';
import { attendingMembers } from '../../utils/availabilityUtils';
import { ChooseWishesSheet } from './ChooseWishesSheet';
import { DecideDaySheet } from './DecideDaySheet';
import { DecideStepSheet } from './DecideStepSheet';
import { IdeaSheet } from './IdeaSheet';

/** The sheet open over the thread; the ones about a step keep its id, to follow its updates. */
export type ThreadSheet =
  | { kind: 'decide-day' | 'decide-wishes' | 'add-wish' | 'add-next' }
  | { kind: 'decide-step' | 'propose-option' | 'remove-step'; stepId: string };

const sheetQuestion = (item: ThreadStep): string =>
  item.kind === 'fixed' ? 'Proposer autre chose' : item.question;

export interface ThreadSheetsProps {
  sheet: ThreadSheet | null;
  thread: UseOutingThreadResult;
  recaps: DayRecap[];
  pendingCount: number;
  onChooseDay: (recap: DayRecap) => void;
  onClose: () => void;
}

/** The sheet opened from a card of the thread, one at a time. */
export const ThreadSheets: React.FC<ThreadSheetsProps> = ({
  sheet,
  thread,
  recaps,
  pendingCount,
  onChooseDay,
  onClose,
}) => {
  const sheetStep =
    sheet && 'stepId' in sheet
      ? thread.steps.find(({ step }) => step.id === sheet.stepId)
      : undefined;

  return (
    <>
      {sheet?.kind === 'decide-day' ? (
        <DecideDaySheet
          recaps={recaps}
          pendingCount={pendingCount}
          onClose={onClose}
          onChoose={(recap) => {
            onClose();
            onChooseDay(recap);
          }}
        />
      ) : null}
      {sheet?.kind === 'decide-wishes' ? (
        <ChooseWishesSheet
          wishes={thread.wishes}
          onClose={onClose}
          onConfirm={(ids) => {
            onClose();
            void thread.addSteps(ids);
          }}
        />
      ) : null}
      {sheet?.kind === 'add-wish' ? (
        <IdeaSheet
          title="Une envie ?"
          showSuggestions
          onClose={onClose}
          onSubmit={thread.addWish}
        />
      ) : null}
      {sheet?.kind === 'add-next' ? (
        <IdeaSheet title="Et après ?" showSuggestions onClose={onClose} onSubmit={thread.addNext} />
      ) : null}
      {sheet?.kind === 'propose-option' && sheetStep ? (
        <IdeaSheet
          title={sheetQuestion(sheetStep)}
          onClose={onClose}
          onSubmit={(title, placeId) => thread.proposeOption(sheetStep.step.id, title, placeId)}
        />
      ) : null}
      {sheet?.kind === 'decide-step' && sheetStep?.kind === 'poll' ? (
        <DecideStepSheet
          question={sheetStep.question}
          options={sheetStep.options}
          attending={attendingMembers(thread.members)}
          onClose={onClose}
          onConfirm={(optionId) => {
            onClose();
            void thread.decideStep(sheetStep.step.id, optionId);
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
