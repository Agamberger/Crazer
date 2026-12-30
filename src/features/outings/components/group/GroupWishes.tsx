import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { UseGroupDecisionResult } from '../../hooks/useGroupDecision';
import { ActivityResult } from '../../types/activities';
import { OutingMember } from '../../types/scheduling';
import { OutingPlace } from '../../types/thread';
import {
  involvedMembers,
  keepWishesLabel,
  leadingIds,
  titlesOf,
  wishVoters,
} from '../../utils/groupTicketUtils';
import { wishIllustration } from '../../utils/illustrationUtils';
import { OutingMap } from '../thread/OutingMap';
import { PickSwitch } from './PickSwitch';
import { VoteList } from './VoteList';
import { VoteRowData } from './VoteRow';

export interface GroupWishesProps {
  wishes: ReadonlyArray<ActivityResult>;
  members: ReadonlyArray<OutingMember>;
  places: OutingPlace[];
  isOrganizer: boolean;
  disabled: boolean;
  decision: UseGroupDecisionResult;
  onToggle: (activityId: string) => void;
  onAdd: () => void;
}

/** « Envies » of the ticket: the wishes filled with the people who like them. */
export const GroupWishes: React.FC<GroupWishesProps> = ({
  wishes,
  members,
  places,
  isOrganizer,
  disabled,
  decision,
  onToggle,
  onAdd,
}) => {
  const { isPicking } = decision;
  const total = involvedMembers(members).length;
  // In the order they were proposed: the rows must not move while the group votes.
  const voted = [...wishes]
    .sort((a, b) => a.activity.createdAt.localeCompare(b.activity.createdAt))
    .map((wish) => ({ wish, voters: wishVoters(wish, members) }));
  const leaders = leadingIds(
    voted.map(({ wish, voters }) => ({ id: wish.activity.id, count: voters.length })),
  );

  const rows = voted.map(({ wish: { activity, myVote }, voters }): VoteRowData => {
    const rank = decision.wishIds.indexOf(activity.id) + 1;
    const detail = activity.note ?? activity.place?.address ?? undefined;
    return {
      id: activity.id,
      title: activity.title,
      detail,
      spokenTitle: [activity.title, detail].filter(Boolean).join(', '),
      illustrations: [wishIllustration(activity.title, activity.place !== null)],
      voters,
      total,
      isLeading: leaders.includes(activity.id),
      isChecked: isPicking ? rank > 0 : myVote === 'accepted',
      mark: isPicking ? String(rank) : undefined,
      onPress: () => (isPicking ? decision.toggleWish(activity.id) : onToggle(activity.id)),
      testID: `wish-${activity.id}`,
    };
  });

  return (
    <View style={styles.container}>
      {rows.length > 0 ? (
        <>
          {isPicking ? (
            <AppText color="secondary">Coche ce que vous gardez, dans l’ordre.</AppText>
          ) : null}
          <VoteList rows={rows} disabled={disabled} />
        </>
      ) : (
        <AppText color="secondary">Aucune envie pour l’instant.</AppText>
      )}
      {isPicking ? null : (
        <Button
          title="Une autre envie"
          leftIcon="add"
          variant="outline"
          fullWidth
          onPress={onAdd}
          testID="btn-thread-add-wish"
        />
      )}
      {isOrganizer && (rows.length > 1 || isPicking) ? (
        <PickSwitch
          isPicking={isPicking}
          title="Garder autre chose"
          keepTitle={keepWishesLabel(titlesOf(wishes, decision.wishIds))}
          canKeep={decision.wishIds.length > 0}
          isSaving={decision.isSaving}
          onKeep={() => void decision.decideWishes()}
          onStart={decision.startPicking}
          onStop={decision.resetWishes}
        />
      ) : null}
      <OutingMap places={places} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
