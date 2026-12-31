import React from 'react';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { stepPhase } from '../../utils/liveUtils';
import { stepDayLabel } from '../../utils/threadUtils';
import { DoneStepCard } from './DoneStepCard';
import { StepCard } from './StepCard';

export interface ThreadStepsProps {
  thread: Pick<UseOutingThreadResult, 'steps' | 'hasFailed' | 'reload'>;
  /** The outing took place: only what the group did is left. */
  isOver: boolean;
  /** Date of the outing: without one, the hours and days of the steps mean nothing. */
  startDate: string | null;
}

/** The steps of an outing to read: what the group did, or what was planned. */
export const ThreadSteps: React.FC<ThreadStepsProps> = ({ thread, isOver, startDate }) => {
  const { steps } = thread;
  const hasDone = steps.some(({ step }) => stepPhase(step) === 'done');

  return (
    <>
      {steps.map((item, index) => {
        const { step } = item;
        const isDone = stepPhase(step) === 'done';
        if (isOver && hasDone && stepPhase(step) === 'upcoming') return null;
        const previousDate = steps[index - 1]?.step.scheduled_for ?? startDate;
        const day = startDate && previousDate ? stepDayLabel(step, previousDate) : undefined;
        return isDone ? (
          <DoneStepCard key={step.id} item={item} day={day} />
        ) : (
          <StepCard
            key={step.id}
            item={item}
            showTime={startDate !== null}
            day={day}
            hasFailed={thread.hasFailed}
            onRetry={thread.reload}
          />
        );
      })}
    </>
  );
};
