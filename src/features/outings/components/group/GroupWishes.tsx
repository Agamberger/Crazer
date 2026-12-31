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
  titlesOf,
  wishVoters,
} from '../../utils/groupTicketUtils';
import { wishIllustration } from '../../utils/illustrationUtils';
import { choiceActionTitle, choiceSheetOf } from '../../utils/placeSheetUtils';
import { OutingMap } from '../thread/OutingMap';
import { PickSwitch } from './PickSwitch';
import { VoteList } from './VoteList';
import { VoteRowData } from './VoteRow';

export interface GroupWishesProps {
  wishes: ReadonlyArray<ActivityResult>;
  members: ReadonlyArray<OutingMember>;
  places: OutingPlace[];
  /** The stub already offers them the winners of the votes. */
  isOrganizer: boolean;
  /** Keeps wishes for everybody. */
  canEdit: boolean;
  disabled: boolean;
  decision: UseGroupDecisionResult;
  onToggle: (activityId: string) => void;
  onAdd: () => void;
}

/** « Envies » of the ticket: the wishes, ranked by the number of people who like them. */
export const GroupWishes: React.FC<GroupWishesProps> = ({
  wishes,
  members,
  places,
  isOrganizer,
  canEdit,
  disabled,
  decision,
  onToggle,
  onAdd,
}) => {
  const { isPicking } = decision;
  const total = involvedMembers(members).length;
  const proposed = [...wishes].sort((a, b) =>
    a.activity.createdAt.localeCompare(b.activity.createdAt),
  );

  const rows = proposed.map((wish): VoteRowData => {
    const { activity, myVote } = wish;
    const rank = decision.wishIds.indexOf(activity.id) + 1;
    const detail = activity.note ?? activity.place?.address ?? undefined;
    const isChecked = isPicking ? rank > 0 : myVote === 'accepted';
    return {
      id: activity.id,
      title: activity.title,
      detail,
      spokenTitle: [activity.title, detail].filter(Boolean).join(', '),
      illustration: wishIllustration(activity.title, activity.place !== null),
      voters: wishVoters(wish, members),
      total,
      isChecked,
      mark: isPicking ? String(rank) : undefined,
      onPress: () => (isPicking ? decision.toggleWish(activity.id) : onToggle(activity.id)),
      sheet: choiceSheetOf(
        places.find(({ id }) => id === activity.place?.id),
        choiceActionTitle(isPicking, isChecked),
      ),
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
          <VoteList rows={rows} showRanks={!isPicking} disabled={disabled} />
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
      {canEdit && (rows.length > (isOrganizer ? 1 : 0) || isPicking) ? (
        <PickSwitch
          isPicking={isPicking}
          title={isOrganizer ? 'Choisir autrement' : 'Choisir pour tous'}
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
