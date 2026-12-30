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

export interface ThreadStepsProps {
  thread: UseOutingThreadResult;
  live: UseOutingLiveResult;
  userId: string | null;
  /** Date of the outing: without one, the hours and days of the steps mean nothing. */
  startDate: string | null;
}

const HEADINGS = { done: 'Fait', current: 'En cours', upcoming: 'À venir' };

const openDirections = (url: string) => {
  Linking.openURL(url).catch(() =>
    toast.error('Impossible d’ouvrir l’itinéraire.', { title: 'Erreur' }),
  );
};

/** The steps of the thread. On the day: what is done, what is in progress, what comes next. */
export const ThreadSteps: React.FC<ThreadStepsProps> = ({ thread, live, userId, startDate }) => {
  const phases = thread.steps.map(({ step }) => stepPhase(step));

  const currentActions = (item: ThreadStep) => {
    const place = destinationOf(item, userId);
    const url = place && directionsUrl(place);
    return (
      <>
        <PresenceLines presence={live.presence} />
        {url ? (
          <CardActions>
            <Button
              title="Itinéraire"
              variant="outline"
              size="sm"
              onPress={() => openDirections(url)}
              testID="btn-directions"
            />
          </CardActions>
        ) : null}
      </>
    );
  };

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
                hasFailed={thread.hasFailed}
                onRetry={thread.reload}
              >
                {live.isLive && phase === 'current' ? currentActions(item) : null}
              </StepCard>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};
