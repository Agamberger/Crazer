import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { ScrollReveal } from '@/shared/hooks';
import { spacing } from '@/shared/theme';
import { UseCreateOutingResult } from '../../hooks/useCreateOuting';
import { FriendPicker } from './FriendPicker';
import { WhenPicker } from './WhenPicker';

type ViewInstance = React.ComponentRef<typeof View>;

export interface WhoWhenStepProps {
  creation: UseCreateOutingResult;
  scroll: ScrollReveal;
  /** « Quand ? », so that the ticket can lead to it. */
  whenRef: React.RefObject<ViewInstance | null>;
  /** Scrolls to « Quand ? » as soon as the step is shown. */
  startsOnWhen: boolean;
}

/** Step 1 of the creation: the friends first, then the days and moments to propose. */
export const WhoWhenStep: React.FC<WhoWhenStepProps> = ({
  creation,
  scroll,
  whenRef,
  startsOnWhen,
}) => {
  const isScrollPending = useRef(startsOnWhen);

  const scrollToWhenOnce = () => {
    if (!isScrollPending.current) return;
    isScrollPending.current = false;
    scroll.scrollToTopOf(whenRef.current);
  };

  return (
    <View style={styles.container}>
      <FriendPicker
        friends={creation.friends}
        selectedIds={creation.invitees.map(({ id }) => id)}
        onToggle={creation.toggleInvitee}
        status={creation.friendsStatus}
        onRetry={creation.retryFriends}
      />
      <View ref={whenRef} onLayout={scrollToWhenOnce}>
        <WhenPicker
          proposals={creation.proposals}
          today={creation.today}
          onMomentsShown={scroll.reveal}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
});
