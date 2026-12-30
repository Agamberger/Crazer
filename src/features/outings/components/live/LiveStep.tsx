import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { toast } from '@/shared/store/useToastStore';
import { spacing } from '@/shared/theme';
import { UseOutingLiveResult } from '../../hooks/useOutingLive';
import { UseOutingThreadResult } from '../../hooks/useOutingThread';
import { UsePlacePickResult } from '../../hooks/usePlacePick';
import { ThreadStep } from '../../types/thread';
import { destinationOf, directionsUrl, stepPhase } from '../../utils/liveUtils';
import { PlaceLine } from '../thread/PlaceLine';
import { ThreadSheet } from '../thread/ThreadSheets';
import { DecidedPlace } from './DecidedPlace';
import { StepOptions } from './StepOptions';

const DELAY_MIN = 30;

export interface LiveStepProps {
  item: ThreadStep;
  thread: UseOutingThreadResult;
  live: UseOutingLiveResult;
  pick: UsePlacePickResult;
  userId: string;
  isOrganizer: boolean;
  onOpenSheet: (sheet: ThreadSheet) => void;
}

const openDirections = (url: string) => {
  Linking.openURL(url).catch(() =>
    toast.error('Impossible d’ouvrir l’itinéraire.', { title: 'Erreur' }),
  );
};

/** The step on screen: where it is or where it could be, and what can be changed. */
export const LiveStep: React.FC<LiveStepProps> = ({
  item,
  thread,
  live,
  pick,
  userId,
  isOrganizer,
  onOpenSheet,
}) => {
  const { step } = item;
  const phase = stepPhase(step);
  const isDisabled = thread.isSaving || live.isSaving;
  const canEdit = isOrganizer || step.created_by === userId;
  const place = destinationOf(item, userId);
  const url = phase === 'done' ? null : place && directionsUrl(place);

  const isDecided = item.kind === 'fixed' && item.isDecided;
  const canChange =
    phase !== 'done' && item.kind === 'fixed' && canEdit && (!isDecided || isOrganizer);

  const action = (title: string, onPress: () => void, id: string) => (
    <Button
      title={title}
      variant="outline"
      disabled={isDisabled}
      onPress={onPress}
      style={styles.action}
      testID={`btn-step-${id}`}
    />
  );

  return (
    <View style={styles.container} testID={`live-step-${step.id}`}>
      {isDecided ? (
        <DecidedPlace title={step.title} place={place} />
      ) : place ? (
        <PlaceLine title={step.title} place={place} />
      ) : null}
      {url || canChange ? (
        <View style={styles.actions}>
          {url ? (
            <Button
              title="Itinéraire"
              leftIcon="navigate"
              variant="outline"
              onPress={() => openDirections(url)}
              style={styles.action}
              testID="btn-directions"
            />
          ) : null}
          {canChange
            ? isDecided
              ? action('Rouvrir le choix', () => void thread.reopenStep(step.id), 'reopen')
              : action(
                  'Autre idée',
                  () => onOpenSheet({ kind: 'propose-option', stepId: step.id }),
                  'propose',
                )
            : null}
        </View>
      ) : null}

      {phase !== 'done' && (item.kind === 'poll' || item.kind === 'split') ? (
        <StepOptions
          item={item}
          title={item.kind === 'split' ? 'Choisis ton groupe' : item.question}
          thread={thread}
          pick={pick}
          isOrganizer={isOrganizer}
          disabled={isDisabled}
          onPropose={() => onOpenSheet({ kind: 'propose-option', stepId: step.id })}
          onOpenMap={() => onOpenSheet({ kind: 'pick-place', stepId: step.id })}
        />
      ) : null}
      {item.kind === 'unavailable' ? (
        <>
          <AppText color="secondary">
            {thread.hasFailed
              ? 'Impossible de charger les propositions.'
              : 'Chargement des propositions…'}
          </AppText>
          {thread.hasFailed ? action('Réessayer', thread.reload, 'retry') : null}
        </>
      ) : null}

      {phase === 'upcoming' && pick.stepId !== step.id ? (
        <View style={styles.actions}>
          {live.isLive
            ? action(`+${DELAY_MIN} min`, () => void live.delayStep(step.id, DELAY_MIN), 'delay')
            : null}
          {canEdit
            ? action(
                'Retirer l’étape',
                () => onOpenSheet({ kind: 'remove-step', stepId: step.id }),
                'remove',
              )
            : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  action: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  container: {
    gap: spacing.md,
  },
});
