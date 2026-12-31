import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { iconSizes, makeStyles, spacing, typography, useTheme } from '@/shared/theme';
import { OutingInvitation } from '../../types/scheduling';
import { invitationWhenLabel, invitedByLabel } from '../../utils/guestAnswerUtils';
import { faceColor } from '../../utils/illustrationUtils';
import { FoldedTicket } from '../ticket/FoldedTicket';

const FACE_SIZE = 26;

export interface InvitationCardProps {
  invitation: OutingInvitation;
  /** The days already over are not announced. */
  now: Date;
  onPress: (invitation: OutingInvitation) => void;
  style?: StyleProp<ViewStyle>;
}

/** A received invitation, as a small ticket still folded: who invites, to what and when. */
export const InvitationCard: React.FC<InvitationCardProps> = React.memo(
  ({ invitation, now, onPress, style }) => {
    const styles = useStyles();
    const { colors } = useTheme();
    const { outing, invitedBy } = invitation;
    const invitedByText = invitedByLabel(invitedBy.name);
    const when = invitationWhenLabel(invitation, now);
    return (
      <FoldedTicket
        stub={
          <AppText weight="bold" style={styles.action}>
            Répondre
          </AppText>
        }
        stubSide="right"
        stubColor={colors.primary}
        bodyColor={colors.surfaceLight}
        dashCount={7}
        onPress={() => onPress(invitation)}
        accessibilityLabel={`${invitedByText} : ${outing.title}, ${when}. Répondre`}
        style={style}
        testID={`invitation-${outing.id}`}
      >
        <View style={styles.line}>
          <Avatar
            name={invitedBy.name}
            imageUrl={invitedBy.avatarUrl}
            size={FACE_SIZE}
            tint={faceColor(invitedBy.id)}
          />
          <AppText weight="semibold" numberOfLines={1} style={styles.detail}>
            {invitedByText}
          </AppText>
        </View>
        <AppText variant="h3" numberOfLines={2} style={styles.title}>
          {outing.title}
        </AppText>
        <View style={styles.line}>
          <Ionicons name="calendar" size={iconSizes.sm} color={colors.textSecondary} />
          <AppText numberOfLines={1} style={styles.detail}>
            {when}
          </AppText>
        </View>
      </FoldedTicket>
    );
  },
);
InvitationCard.displayName = 'InvitationCard';

const useStyles = makeStyles(({ colors }) => ({
  action: {
    color: colors.onPrimary,
    fontSize: typography.fontSizes.sm,
  },
  detail: {
    color: colors.textSecondary,
    flexShrink: 1,
    fontSize: typography.fontSizes.sm,
  },
  line: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  title: {
    fontSize: typography.fontSizes.md,
  },
}));
