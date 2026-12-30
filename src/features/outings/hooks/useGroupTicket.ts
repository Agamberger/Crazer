import { useState } from 'react';
import { OutingRow } from '@/shared/types';
import { TicketStub } from '../components/ticket/TicketFrame';
import { GroupAction, GroupTab } from '../types/groupTicket';
import { groupAction, groupActionLabel } from '../utils/groupTicketUtils';
import { useGroupDecision, UseGroupDecisionResult } from './useGroupDecision';
import { UseOutingHubResult } from './useOutingHub';
import { useOutingThread, UseOutingThreadResult } from './useOutingThread';

export interface GroupTicketInput {
  outing: OutingRow;
  hub: UseOutingHubResult;
  userId: string;
  /** Opens the days, when there is none to keep. */
  onProposeDays: () => void;
}

export interface UseGroupTicketResult {
  thread: UseOutingThreadResult;
  decision: UseGroupDecisionResult;
  tab: GroupTab;
  openTab: (tab: GroupTab) => void;
  /** The one thing to do next. */
  stub: TicketStub;
  addWish: { isOpen: boolean; open: () => void; close: () => void };
}

/** State of the ticket of the group: the part on screen, and what its stub does. */
export const useGroupTicket = ({
  outing,
  hub,
  userId,
  onProposeDays,
}: GroupTicketInput): UseGroupTicketResult => {
  const { isOrganizer, recaps, scheduling } = hub;
  const thread = useOutingThread(outing, scheduling, userId);
  const { members, wishes, myDays } = thread;
  const [tab, setTab] = useState<GroupTab>(outing.start_date ? 'wishes' : 'when');
  const [isAddingWish, setIsAddingWish] = useState(false);

  const decision = useGroupDecision({
    outing,
    recaps,
    wishes,
    members,
    addSteps: thread.addSteps,
    onDayDecided: () => setTab('wishes'),
  });
  const keptTitles = decision.wishIds.flatMap((id) =>
    wishes.filter(({ activity }) => activity.id === id).map(({ activity }) => activity.title),
  );

  const openTab = (next: GroupTab) => {
    decision.stopPicking();
    setTab(next);
  };

  const action = groupAction({
    tab,
    isOrganizer,
    hasDate: outing.start_date !== null,
    recaps,
    hasMyDay: myDays.length > 0,
    wishCount: wishes.length,
    hasMyWish: wishes.some(({ myVote }) => myVote === 'accepted'),
    day: decision.day,
    keptTitles,
    isPicking: decision.isPicking,
  });

  const run = (next: GroupAction) => {
    switch (next.kind) {
      case 'open':
        return openTab(next.tab);
      case 'takeAllDays':
        return void thread.takeAllDays();
      case 'wantAllWishes':
        return void thread.wantAllWishes();
      case 'proposeDays':
        return onProposeDays();
      case 'decideDay':
        return decision.decideDay();
      case 'addWish':
        return setIsAddingWish(true);
      case 'pickWishes':
        return decision.startPicking();
      case 'decideWishes':
        return void decision.decideWishes();
      case 'waitForPick':
      case 'wait':
        return undefined;
    }
  };

  const isDeciding = action.kind === 'decideDay' || action.kind === 'decideWishes';
  return {
    thread,
    decision,
    tab,
    openTab,
    stub: {
      title: groupActionLabel(
        action,
        isOrganizer,
        members.find((member) => member.isOrganizer),
        recaps.map(({ day }) => day),
      ),
      icon: isDeciding ? 'checkmark' : undefined,
      onPress: () => run(action),
      loading: decision.isSaving,
      disabled: action.kind === 'wait' || action.kind === 'waitForPick',
      testID: 'btn-group-action',
    },
    addWish: {
      isOpen: isAddingWish,
      open: () => setIsAddingWish(true),
      close: () => setIsAddingWish(false),
    },
  };
};
