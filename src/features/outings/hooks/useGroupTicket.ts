import { useState } from 'react';
import { OutingRow } from '@/shared/types';
import { TicketStub } from '../components/ticket/TicketFrame';
import { GroupAction, GroupTab } from '../types/groupTicket';
import { groupAction, groupActionLabel, titlesOf } from '../utils/groupTicketUtils';
import { inviteActionLabel, toTicketPerson } from '../utils/inviteeUtils';
import { upcomingDays } from '../utils/momentUtils';
import { useGroupDecision, UseGroupDecisionResult } from './useGroupDecision';
import { useInviteFriends, UseInviteFriendsResult } from './useInviteFriends';
import { UseOutingHubResult } from './useOutingHub';
import { useMomentVotes, UseMomentVotesResult } from './useMomentVotes';
import { useProposalNews } from './useProposalNews';
import { useOutingThread, UseOutingThreadResult } from './useOutingThread';

export interface GroupTicketInput {
  outing: OutingRow;
  hub: UseOutingHubResult;
  userId: string;
  now: Date;
  /** Opens the days, when there is none to keep. */
  onProposeDays: () => void;
}

export interface UseGroupTicketResult {
  thread: UseOutingThreadResult;
  moments: UseMomentVotesResult;
  decision: UseGroupDecisionResult;
  /** Friends being invited. */
  invitation: UseInviteFriendsResult;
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
  now,
  onProposeDays,
}: GroupTicketInput): UseGroupTicketResult => {
  const { isOrganizer, rights, scheduling } = hub;
  const thread = useOutingThread(outing, scheduling, userId);
  const { members, wishes } = thread;
  const moments = useMomentVotes(outing, scheduling, userId, now);
  const { votes } = moments;
  useProposalNews(votes, userId);
  const [tab, setTab] = useState<GroupTab>(outing.start_date ? 'wishes' : 'when');
  const [isAddingWish, setIsAddingWish] = useState(false);

  const invitation = useInviteFriends(outing, members, rights.canInvite && tab === 'who');

  const decision = useGroupDecision({
    outing,
    votes,
    wishes,
    members,
    addSteps: thread.addSteps,
    onMomentDecided: () => setTab('wishes'),
  });
  const keptTitles = titlesOf(wishes, decision.wishIds);

  const openTab = (next: GroupTab) => {
    decision.stopPicking();
    setTab(next);
  };

  const action = groupAction({
    tab,
    isOrganizer,
    hasDate: outing.start_date !== null,
    hasDays: upcomingDays(scheduling?.days ?? [], now).length > 0,
    hasMyDay: moments.hasVoted,
    wishCount: wishes.length,
    hasMyWish: wishes.some(({ myVote }) => myVote === 'accepted'),
    choice: decision.choice,
    keptTitles,
    isPicking: decision.isPicking,
  });

  const run = (next: GroupAction) => {
    switch (next.kind) {
      case 'open':
        return openTab(next.tab);
      case 'takeAllDays':
        return void moments.takeAll();
      case 'wantAllWishes':
        return void thread.wantAllWishes();
      case 'proposeDays':
        return onProposeDays();
      case 'decideDay':
        return decision.decideMoment();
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

  const { invitees } = invitation;
  const inviteStub: TicketStub = {
    title: inviteActionLabel(invitees.map(toTicketPerson)),
    onPress: () => void invitation.invite(),
    loading: invitation.isInviting,
    testID: 'btn-hub-invite',
  };
  const canDecide = tab === 'when' && !outing.start_date ? rights.canChooseDay : rights.canEdit;
  const isDeciding = action.kind === 'decideDay' || action.kind === 'decideWishes';
  return {
    thread,
    moments,
    decision,
    tab,
    openTab,
    invitation,
    stub:
      tab === 'who' && invitees.length > 0
        ? inviteStub
        : {
            title: groupActionLabel(
              action,
              isOrganizer,
              canDecide ? undefined : members.find((member) => member.isOrganizer),
              votes.map(({ day }) => day),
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
