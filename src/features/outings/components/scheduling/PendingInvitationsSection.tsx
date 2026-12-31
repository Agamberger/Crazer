import React from 'react';
import { ScrollView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { SectionHeader } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { useNow } from '../../hooks/useNow';
import { OutingInvitation } from '../../types/scheduling';
import { InvitationCard } from './InvitationCard';

/** Leaves the edge of the next ticket visible on a phone. */
const TICKET_WIDTH = 292;

export interface PendingInvitationsSectionProps {
  invitations: OutingInvitation[];
  onOpenInvitation: (invitation: OutingInvitation) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * The received invitations, hidden when there is none. A single ticket takes the whole width;
 * several are side by side, from one edge of the screen to the other.
 */
export const PendingInvitationsSection: React.FC<PendingInvitationsSectionProps> = ({
  invitations,
  onOpenInvitation,
  style,
}) => {
  const now = useNow(invitations.length > 0);
  if (invitations.length === 0) return null;
  const hasSeveral = invitations.length > 1;
  const tickets = invitations.map((invitation) => (
    <InvitationCard
      key={invitation.outing.id}
      invitation={invitation}
      now={now}
      onPress={onOpenInvitation}
      style={hasSeveral ? styles.ticket : undefined}
    />
  ));
  return (
    <View style={style} testID="pending-invitations">
      <SectionHeader
        title={hasSeveral ? `${invitations.length} invitations` : 'Invitation'}
        style={styles.header}
      />
      {hasSeveral ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={TICKET_WIDTH + spacing.sm}
          decelerationRate="fast"
          contentContainerStyle={styles.row}
        >
          {tickets}
        </ScrollView>
      ) : (
        <View style={styles.single}>{tickets}</View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    marginTop: 0,
    paddingHorizontal: spacing.md,
  },
  row: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  single: {
    paddingHorizontal: spacing.md,
  },
  ticket: {
    width: TICKET_WIDTH,
  },
});
