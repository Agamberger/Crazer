import { useEffect, useRef } from 'react';
import { toast } from '@/shared/store/useToastStore';
import { getFirstName } from '@/shared/utils/nameUtils';
import { MomentVote } from '../types/groupTicket';
import { choiceId } from '../utils/momentVoteUtils';
import { nameChoice } from '../utils/proposalCalendarUtils';

/**
 * Tells when somebody else proposes a moment while the ticket is on screen: « Malik propose
 * dimanche aprem ».
 * @param votes the moments known when the ticket opens are not told.
 */
export const useProposalNews = (votes: ReadonlyArray<MomentVote>, userId: string): void => {
  const known = useRef<ReadonlySet<string>>(new Set(votes.map(choiceId)));

  useEffect(() => {
    const added = votes.filter((vote) => !known.current.has(choiceId(vote)));
    known.current = new Set(votes.map(choiceId));
    const [first, ...others] = added.filter(({ voters }) =>
      voters.every((voter) => voter.userId !== userId),
    );
    if (!first) return;
    const name = getFirstName(first.voters[0].displayName);
    toast.info(
      others.length > 0
        ? `${name} propose d’autres moments`
        : `${name} propose ${nameChoice(
            first,
            votes.map(({ day }) => day),
          )}`,
    );
  }, [votes, userId]);
};
