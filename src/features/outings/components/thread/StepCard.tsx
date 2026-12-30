import React from 'react';
import { AppText, Button } from '@/shared/components';
import { ThreadStep } from '../../types/thread';
import { stepTime } from '../../utils/threadUtils';
import { CardActions } from './CardActions';
import { ChoiceRow } from './ChoiceRow';
import { PlaceLine } from './PlaceLine';
import { ThreadCard } from './ThreadCard';

export interface StepCardProps {
  item: ThreadStep;
  /** The time is only shown once the outing has a date. */
  showTime: boolean;
  /** Its day, when it is not the one of the step before. */
  day?: string;
  /** On the day: replaces the planned time and the state. */
  liveStatus?: string;
  /** The group is there right now. */
  isCurrent?: boolean;
  /** The options could not be loaded. */
  hasFailed: boolean;
  onRetry: () => void;
  /** Added at the bottom of the card. */
  children?: React.ReactNode;
}

const STATES: Record<ThreadStep['kind'], string> = {
  fixed: 'Prévu',
  poll: 'À choisir ensemble',
  split: 'En groupes',
  unavailable: 'À plusieurs',
};

/** A step of the thread: decided, being chosen by the group, or done in several groups. */
export const StepCard: React.FC<StepCardProps> = ({
  item,
  showTime,
  day,
  liveStatus,
  isCurrent = false,
  hasFailed,
  onRetry,
  children,
}) => {
  const { step } = item;
  const testID = `thread-step-${step.id}`;
  const isDone = item.kind === 'fixed' || item.kind === 'split';
  const state = STATES[item.kind];
  const status = liveStatus ?? (showTime ? `${stepTime(step)} · ${state}` : state);

  return (
    <ThreadCard
      mark={isDone ? String(item.number) : '?'}
      tone={isDone ? 'done' : 'question'}
      status={day ? `${day} · ${status}` : status}
      title={item.kind === 'fixed' ? item.title : item.question}
      isHighlighted={isCurrent}
      testID={testID}
    >
      {item.kind === 'fixed' && item.place ? (
        <PlaceLine title={item.title} place={item.place} />
      ) : null}

      {item.kind === 'unavailable' ? (
        <>
          <AppText color="secondary">
            {hasFailed ? 'Impossible de charger les propositions.' : 'Chargement des propositions…'}
          </AppText>
          {hasFailed ? (
            <CardActions>
              <Button
                title="Réessayer"
                variant="outline"
                size="sm"
                onPress={onRetry}
                testID={`${testID}-retry`}
              />
            </CardActions>
          ) : null}
        </>
      ) : null}

      {item.kind === 'poll' && item.options.length === 0 ? (
        <AppText color="secondary">Pas encore d’idée.</AppText>
      ) : null}
      {item.kind === 'poll'
        ? item.options.map(({ option, place, voters }) => (
            <ChoiceRow
              key={option.id}
              title={option.title}
              place={place}
              members={voters}
              emptyLabel="Pas encore de voix"
              testID={`option-${option.id}`}
            />
          ))
        : null}
      {item.kind === 'split'
        ? item.groups.map(({ option, place, members }, index) => (
            <ChoiceRow
              key={option.id}
              title={`Groupe ${index + 1} · ${option.title}`}
              placeTitle={option.title}
              place={place}
              members={members}
              testID={`option-${option.id}`}
            />
          ))
        : null}
      {children}
    </ThreadCard>
  );
};
