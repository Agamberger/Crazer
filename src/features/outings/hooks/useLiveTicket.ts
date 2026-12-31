import { useCallback, useState } from 'react';
import { IconName } from '@/shared/components';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { TicketStub } from '../components/ticket/TicketFrame';
import { LiveAction, LiveProgress, LiveStage, LiveView } from '../types/liveTicket';
import { ThreadStep } from '../types/thread';
import {
  liveAction,
  liveActionLabel,
  liveProgress,
  liveStage,
  winningOption,
} from '../utils/liveTicketUtils';
import { UseOutingHubResult } from './useOutingHub';
import { useOutingLive, UseOutingLiveResult } from './useOutingLive';
import { usePlacePick, UsePlacePickResult } from './usePlacePick';
import { useOutingThread, UseOutingThreadResult } from './useOutingThread';

const NOW: LiveView = { kind: 'now' };

const ACTION_ICONS: Record<LiveAction['kind'], IconName | undefined> = {
  chooseDay: 'calendar',
  vote: 'chevron-forward',
  wait: undefined,
  choosing: undefined,
  start: 'play',
  backToNow: undefined,
  goTo: 'walk',
  arrive: 'location',
  comeBack: 'walk',
  leave: 'home',
  finish: 'flag',
};

export interface UseLiveTicketResult extends LiveProgress {
  thread: UseOutingThreadResult;
  live: UseOutingLiveResult;
  stage: LiveStage;
  view: LiveView['kind'];
  /** The step on screen: the one opened, else the one in progress. */
  shown: ThreadStep | undefined;
  open: (view: LiveView) => void;
  backToNow: () => void;
  /** Choice of a place for everybody, confirmed under the places. */
  pick: UsePlacePickResult;
  /** The one thing to do next. */
  stub: TicketStub;
}

/** State of the ticket on the day: what is on screen, and what its stub does. */
export const useLiveTicket = (
  outing: OutingRow,
  hub: UseOutingHubResult,
  onChooseDay: () => void,
): UseLiveTicketResult => {
  const { userId, rights, scheduling } = hub;
  const thread = useOutingThread(outing, scheduling, userId);
  const live = useOutingLive(outing, thread.members, userId);
  const [opened, setOpened] = useState<LiveView>(NOW);
  const pick = usePlacePick(thread.steps);
  const { stop: stopPicking } = pick;
  const { current, next } = liveProgress(thread.steps);
  const stage = liveStage(outing, live.now);

  const viewed =
    opened.kind === 'step' ? thread.steps.find(({ step }) => step.id === opened.stepId) : undefined;
  // The step opened may have been removed by somebody else.
  const view = opened.kind === 'step' && !viewed ? 'now' : opened.kind;
  const open = useCallback(
    (nextView: LiveView) => {
      stopPicking();
      setOpened(nextView);
    },
    [stopPicking],
  );
  const backToNow = useCallback(() => open(NOW), [open]);

  const action: LiveAction = pick.stepId
    ? { kind: 'choosing' }
    : liveAction({
        stage,
        steps: thread.steps,
        view,
        viewed,
        current,
        next,
        myStatus: live.myStatus,
        canEnd: live.canEnd,
      });

  const goTo = async (item: ThreadStep) => {
    const winner = rights.canEdit && item.kind === 'poll' ? winningOption(item.options) : null;
    if (winner) {
      if (!(await thread.decideStep(item.step.id, winner.option.id))) return;
      toast.success(`${winner.option.title} l’emporte.`);
    }
    await live.goToStep(item.step.id);
    backToNow();
  };

  const run = async (chosen: LiveAction): Promise<void> => {
    switch (chosen.kind) {
      case 'chooseDay':
        return onChooseDay();
      case 'vote':
        return open({ kind: 'step', stepId: chosen.item.step.id });
      case 'wait':
      case 'choosing':
        return undefined;
      case 'start':
        await live.start();
        return backToNow();
      case 'backToNow':
        return backToNow();
      case 'goTo':
        return goTo(chosen.item);
      case 'arrive':
        return live.setPresence('here', chosen.stepId);
      case 'comeBack':
        return live.setPresence('on_the_way');
      case 'leave':
        return live.setPresence('left');
      case 'finish':
        return live.finish();
    }
  };

  return {
    thread,
    live,
    current,
    next,
    stage,
    view,
    shown: viewed ?? (view === 'now' ? current : undefined),
    open,
    backToNow,
    pick,
    stub: {
      title: liveActionLabel(action, {
        stage,
        startDate: outing.start_date,
        canChooseDay: rights.canChooseDay,
        now: live.now,
      }),
      icon: ACTION_ICONS[action.kind],
      onPress: () => void run(action),
      loading: live.isSaving,
      disabled: thread.isSaving || action.kind === 'wait' || action.kind === 'choosing',
      testID: 'btn-live-action',
    },
  };
};
