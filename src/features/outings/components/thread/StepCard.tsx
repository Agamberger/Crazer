import React from 'react';
import { AppText, Button, IconButton } from '@/shared/components';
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
  isOrganizer: boolean;
  canTakePart: boolean;
  /** The organizer and the author of the step remove it, or question its place. */
  canEdit: boolean;
  disabled: boolean;
  /** The options could not be loaded. */
  hasFailed: boolean;
  onRetry: () => void;
  onPropose: () => void;
  onChoose: (optionId: string, chosen: boolean) => void;
  onDecide: () => void;
  onReopen: () => void;
  onRemove: () => void;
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
  isOrganizer,
  canTakePart,
  canEdit,
  disabled,
  hasFailed,
  onRetry,
  onPropose,
  onChoose,
  onDecide,
  onReopen,
  onRemove,
  children,
}) => {
  const { step } = item;
  const testID = `thread-step-${step.id}`;
  const title = item.kind === 'fixed' ? item.title : item.question;
  const isDone = item.kind === 'fixed' || item.kind === 'split';
  const state = STATES[item.kind];
  const status = liveStatus ?? (showTime ? `${stepTime(step)} · ${state}` : state);
  const button = (label: string, onPress: () => void, id: string, primary = false) => (
    <Button
      title={label}
      variant={primary ? 'primary' : 'outline'}
      size="sm"
      disabled={disabled}
      onPress={onPress}
      testID={`${testID}-${id}`}
    />
  );

  return (
    <ThreadCard
      mark={isDone ? String(item.number) : '?'}
      tone={isDone ? 'done' : 'question'}
      status={day ? `${day} · ${status}` : status}
      title={title}
      isHighlighted={isCurrent}
      action={
        canEdit ? (
          <IconButton
            icon="close"
            variant="ghost"
            accessibilityLabel={`Retirer ${step.title}`}
            onPress={onRemove}
            testID={`${testID}-remove`}
          />
        ) : undefined
      }
      testID={testID}
    >
      {item.kind === 'fixed' && item.place ? (
        <PlaceLine title={item.title} place={item.place} />
      ) : null}
      {item.kind === 'fixed' && canEdit && (!item.isDecided || isOrganizer) ? (
        <CardActions>
          {item.isDecided
            ? button('Rouvrir le choix', onReopen, 'reopen')
            : button('Proposer autre chose', onPropose, 'propose')}
        </CardActions>
      ) : null}

      {item.kind === 'unavailable' ? (
        <>
          <AppText color="secondary">
            {hasFailed ? 'Impossible de charger les propositions.' : 'Chargement des propositions…'}
          </AppText>
          {hasFailed ? <CardActions>{button('Réessayer', onRetry, 'retry')}</CardActions> : null}
        </>
      ) : null}

      {item.kind === 'poll' ? (
        <>
          {item.options.length === 0 ? (
            <AppText color="secondary">Pas encore d’idée. Tu peux aussi voir sur place.</AppText>
          ) : null}
          {item.options.map(({ option, place, voters, isMine }) => (
            <ChoiceRow
              key={option.id}
              title={option.title}
              place={place}
              members={voters}
              emptyLabel="Pas encore de voix"
              buttonLabel={isMine ? 'Mon choix' : 'Choisir'}
              selected={isMine}
              disabled={disabled}
              onToggle={canTakePart ? () => onChoose(option.id, !isMine) : undefined}
              testID={`option-${option.id}`}
            />
          ))}
          {canTakePart ? (
            <CardActions>
              {button('+ Une idée', onPropose, 'propose')}
              {isOrganizer && item.options.length > 0
                ? button('Décider', onDecide, 'decide', true)
                : null}
            </CardActions>
          ) : null}
        </>
      ) : null}

      {item.kind === 'split' ? (
        <>
          {item.groups.map(({ option, place, members, isMine }, index) => (
            <ChoiceRow
              key={option.id}
              title={`Groupe ${index + 1} · ${option.title}`}
              placeTitle={option.title}
              place={place}
              members={members}
              buttonLabel={isMine ? 'Mon groupe' : 'Rejoindre'}
              selected={isMine}
              disabled={disabled}
              onToggle={canTakePart ? () => !isMine && onChoose(option.id, true) : undefined}
              testID={`option-${option.id}`}
            />
          ))}
          {isOrganizer ? (
            <CardActions>{button('Rouvrir le choix', onReopen, 'reopen')}</CardActions>
          ) : null}
        </>
      ) : null}
      {children}
    </ThreadCard>
  );
};
