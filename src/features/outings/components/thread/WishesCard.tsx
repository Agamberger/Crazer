import React from 'react';
import { AppText, Button } from '@/shared/components';
import { ActivityResult } from '../../types/activities';
import { OutingMember } from '../../types/scheduling';
import { CardActions } from './CardActions';
import { ChoiceRow } from './ChoiceRow';
import { ThreadCard } from './ThreadCard';

export interface WishesCardProps {
  wishes: ActivityResult[];
  members: OutingMember[];
  isOrganizer: boolean;
  canTakePart: boolean;
  disabled: boolean;
  onToggle: (activityId: string) => void;
  onAdd: () => void;
  onDecide: () => void;
}

/** « On fait quoi ? »: the wishes of the group, before anything is in the programme. */
export const WishesCard: React.FC<WishesCardProps> = ({
  wishes,
  members,
  isOrganizer,
  canTakePart,
  disabled,
  onToggle,
  onAdd,
  onDecide,
}) => (
  <ThreadCard
    mark="?"
    tone="question"
    status={canTakePart ? 'Coche tout ce qui te tente' : 'Les envies du groupe'}
    title="On fait quoi ?"
    testID="thread-wishes"
  >
    {wishes.length === 0 ? <AppText color="secondary">Aucune envie pour l’instant.</AppText> : null}
    {wishes.map(({ activity, acceptedUserIds, myVote }) => (
      <ChoiceRow
        key={activity.id}
        title={activity.title}
        detail={activity.note ?? undefined}
        place={activity.place}
        members={members.filter((member) => acceptedUserIds.includes(member.userId))}
        emptyLabel="Personne pour l’instant"
        buttonLabel="Ça me tente"
        selected={myVote === 'accepted'}
        disabled={disabled}
        onToggle={canTakePart ? () => onToggle(activity.id) : undefined}
        testID={`wish-${activity.id}`}
      />
    ))}
    {canTakePart ? (
      <CardActions>
        <Button
          title="Une envie"
          leftIcon="add"
          variant="outline"
          size="sm"
          onPress={onAdd}
          testID="btn-thread-add-wish"
        />
        {isOrganizer && wishes.length > 0 ? (
          <Button title="Décider" size="sm" onPress={onDecide} testID="btn-decide-wishes" />
        ) : null}
      </CardActions>
    ) : null}
  </ThreadCard>
);
