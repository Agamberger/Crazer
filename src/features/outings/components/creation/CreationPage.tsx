import React from 'react';
import { ScrollReveal } from '@/shared/hooks';
import { UseCreateOutingResult } from '../../hooks/useCreateOuting';
import { TicketFlights } from '../../hooks/useTicketFlights';
import { CreationPart } from '../../types/creation';
import { FriendPicker } from './FriendPicker';
import { FriendsPlaceholder } from './FriendsPlaceholder';
import { WhenPicker } from './WhenPicker';
import { WishesStep } from './WishesStep';

export interface CreationPageProps {
  creation: UseCreateOutingResult;
  part: CreationPart;
  scroll: ScrollReveal;
  flights: TicketFlights;
}

/** Page that fills in one part of the ticket. */
export const CreationPage: React.FC<CreationPageProps> = ({ creation, part, scroll, flights }) => {
  if (part === 'who') {
    if (creation.friends.length === 0) {
      return (
        <FriendsPlaceholder
          status={creation.friendsStatus}
          onRetry={creation.retryFriends}
          title="Pas encore d’amis"
          description="Prépare la sortie maintenant, tu inviteras des amis plus tard."
        />
      );
    }
    return (
      <FriendPicker
        friends={creation.friends}
        selectedIds={creation.invitees.map(({ id }) => id)}
        onToggle={creation.toggleInvitees}
        flights={flights}
      />
    );
  }
  if (part === 'when') {
    return (
      <WhenPicker
        proposals={creation.proposals}
        today={creation.today}
        onMomentsShown={scroll.reveal}
        flights={flights}
      />
    );
  }
  return (
    <WishesStep
      wishes={creation.wishes}
      offeredWishes={creation.offeredWishes}
      query={creation.wishQuery}
      onChangeQuery={creation.setWishQuery}
      onAdd={creation.addWishTitle}
      onAddPlace={creation.addPlaceWish}
      onRemove={creation.removeWishTitle}
      flights={flights}
    />
  );
};
