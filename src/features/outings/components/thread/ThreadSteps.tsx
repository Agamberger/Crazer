import React from 'react';
import { Linking } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { toast } from '@/shared/store/useToastStore';
import { UseOutingLiveResult } from '../../hooks/useOutingLive';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { ThreadStep } from '../../types/thread';
import { destinationOf, directionsUrl, liveStatus, stepPhase } from '../../utils/liveUtils';
import { stepDayLabel } from '../../utils/threadUtils';
import { CardActions } from './CardActions';
import { DoneStepCard } from './DoneStepCard';
import { PresenceLines } from './PresenceLines';
import { StepCard } from './StepCard';
import { ThreadSheet } from './ThreadSheets';

export interface ThreadStepsProps {
  thread: UseOutingThreadResult;
  live: UseOutingLiveResult;
  userId: string | null;
  isOrganizer: boolean;
  /** Date of the outing: without one, the hours and days of the steps mean nothing. */
  startDate: string | null;
  onOpenSheet: (sheet: ThreadSheet) => void;
}

const DELAY_MIN = 30;
const HEADINGS = { done: 'Fait', current: 'En cours', upcoming: 'À venir' };

const openDirections = (url: string) => {
  Linking.openURL(url).catch(() =>
    toast.error('Impossible d’ouvrir l’itinéraire.', { title: 'Erreur' }),
  );
};

/** The steps of the thread. On the day: what is done, what is in progress, what comes next. */
export const ThreadSteps: React.FC<ThreadStepsProps> = ({
  thread,
  live,
  userId,
  isOrganizer,
  startDate,
  onOpenSheet,
}) => {
  const { canTakePart } = thread;
  const isDisabled = thread.isSaving || live.isSaving;
  const phases = thread.steps.map(({ step }) => stepPhase(step));
  const hasCurrent = phases.includes('current');

  const currentActions = (item: ThreadStep) => {
    const place = destinationOf(item, userId);
    const url = place && directionsUrl(place);
    const isComing = live.myStatus === 'on_the_way';
    return (
      <>
        <PresenceLines presence={live.presence} />
        {isComing || url ? (
          <CardActions>
            {isComing ? (
              <Button
                title="J’y suis"
                size="sm"
                disabled={isDisabled}
                onPress={() => void live.setPresence('here', item.step.id)}
                testID="btn-im-here"
              />
            ) : null}
            {url ? (
              <Button
                title="Itinéraire"
                variant="outline"
                size="sm"
                onPress={() => openDirections(url)}
                testID="btn-directions"
              />
            ) : null}
          </CardActions>
        ) : null}
      </>
    );
  };

  const upcomingActions = ({ step }: ThreadStep, isNext: boolean) => (
    <CardActions>
      <Button
        title="On y va"
        variant={isNext ? 'primary' : 'outline'}
        size="sm"
        disabled={isDisabled}
        accessibilityLabel={`On y va : ${step.title}`}
        onPress={() => void live.goToStep(step.id)}
        testID={`thread-step-${step.id}-go`}
      />
      <Button
        title={`+${DELAY_MIN} min`}
        variant="outline"
        size="sm"
        disabled={isDisabled}
        accessibilityLabel={`Décaler ${step.title} de ${DELAY_MIN} minutes`}
        onPress={() => void live.delayStep(step.id, DELAY_MIN)}
        testID={`thread-step-${step.id}-delay`}
      />
    </CardActions>
  );

  return (
    <>
      {thread.steps.map((item, index) => {
        const { step } = item;
        const phase = phases[index];
        const isFirstOfPhase = index === 0 || phases[index - 1] !== phase;
        // Once it is over, the outing is what the group did.
        if (live.isOver && phase === 'upcoming' && phases[0] === 'done') return null;
        const previousDate = thread.steps[index - 1]?.step.scheduled_for ?? startDate;
        const day = startDate && previousDate ? stepDayLabel(step, previousDate) : undefined;
        const heading =
          live.isLive && isFirstOfPhase ? (
            <AppText variant="bodySmall" weight="bold" color="secondary" accessibilityRole="header">
              {HEADINGS[phase]}
            </AppText>
          ) : null;
        const actions =
          phase === 'current'
            ? currentActions(item)
            : canTakePart
              ? upcomingActions(item, !hasCurrent && isFirstOfPhase)
              : null;

        return (
          <React.Fragment key={step.id}>
            {heading}
            {phase === 'done' ? (
              <DoneStepCard item={item} day={day} now={live.now} />
            ) : (
              <StepCard
                item={item}
                showTime={startDate !== null}
                day={day}
                liveStatus={live.isLive ? liveStatus(step, live.now) : undefined}
                isCurrent={live.isLive && phase === 'current'}
                isOrganizer={isOrganizer}
                canTakePart={canTakePart}
                canEdit={isOrganizer || (canTakePart && step.created_by === userId)}
                disabled={isDisabled}
                hasFailed={thread.hasFailed}
                onRetry={thread.reload}
                onPropose={() => onOpenSheet({ kind: 'propose-option', stepId: step.id })}
                onChoose={(optionId, chosen) => void thread.chooseOption(optionId, chosen)}
                onDecide={() => onOpenSheet({ kind: 'decide-step', stepId: step.id })}
                onReopen={() => void thread.reopenStep(step.id)}
                onRemove={() => onOpenSheet({ kind: 'remove-step', stepId: step.id })}
              >
                {live.isLive ? actions : null}
              </StepCard>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};
