import React from 'react';
import { Button, IconName } from '@/shared/components';
import { UseOutingLiveResult } from '../../hooks/useOutingLive';
import { ThreadStep } from '../../types/thread';

const DELAY_MIN = 30;

export interface LiveMenuActionsProps {
  live: UseOutingLiveResult;
  next: ThreadStep | undefined;
  /** The hours can be changed by the user. */
  canEdit: boolean;
  onOpenWho: () => void;
  /** Opens the date and the days; they no longer change once the group has left. */
  onOpenWhen: () => void;
  /** Called with each action, to close the menu. */
  onDone: () => void;
}

/** What is not the main action on the day: being late, going home, ending for everybody. */
export const LiveMenuActions: React.FC<LiveMenuActionsProps> = ({
  live,
  next,
  canEdit,
  onOpenWho,
  onOpenWhen,
  onDone,
}) => {
  const hasLeft = live.myStatus === 'left';
  const action = (title: string, icon: IconName, onPress: () => void, testID: string) => (
    <Button
      title={title}
      leftIcon={icon}
      variant="outline"
      fullWidth
      disabled={live.isSaving}
      onPress={() => {
        onDone();
        onPress();
      }}
      testID={testID}
    />
  );

  return (
    <>
      {live.isLive && next && canEdit
        ? action(
            `Décaler la suite de ${DELAY_MIN} min`,
            'time-outline',
            () => void live.delayStep(next.step.id, DELAY_MIN),
            'btn-delay-next',
          )
        : null}
      {live.isLive && live.myStatus
        ? action(
            hasLeft ? 'Je reviens' : 'Je rentre',
            hasLeft ? 'walk-outline' : 'home-outline',
            () => void live.setPresence(hasLeft ? 'on_the_way' : 'left'),
            'btn-leave-outing',
          )
        : null}
      {live.isLive && live.canEnd
        ? action(
            'Finir la sortie pour tous',
            'flag-outline',
            () => void live.finish(),
            'btn-finish-outing',
          )
        : null}
      {live.isLive
        ? null
        : action('Date et jours proposés', 'calendar-outline', onOpenWhen, 'hub-row-when')}
      {action('Qui vient ?', 'people-outline', onOpenWho, 'hub-row-who')}
    </>
  );
};
