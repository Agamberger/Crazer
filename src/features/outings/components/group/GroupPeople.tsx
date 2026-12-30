import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppText, Avatar, Button, IconName } from '@/shared/components';
import { makeStyles, radii, spacing, useTheme } from '@/shared/theme';
import { PARTICIPANT_STATUS_CONFIG } from '@/shared/types';
import { getFirstName } from '@/shared/utils/nameUtils';
import { OutingMember } from '../../types/scheduling';
import { faceColor } from '../../utils/illustrationUtils';
import { TileGrid } from '../ticket/TileGrid';

const FACE_SIZE = 72;

const STATUS_BADGES: Partial<Record<OutingMember['status'], IconName>> = {
  accepted: 'checkmark',
  maybe: 'help',
  declined: 'close',
};

const Person: React.FC<{ member: OutingMember; isMe: boolean }> = ({ member, isMe }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { status, isOrganizer } = member;
  const name = isMe ? 'Toi' : getFirstName(member.displayName);
  const answer = isOrganizer ? 'Organise' : PARTICIPANT_STATUS_CONFIG[status].label;
  const badge = STATUS_BADGES[status];
  const isComing = status === 'accepted';
  return (
    <View
      style={styles.person}
      accessible
      accessibilityLabel={`${name} : ${answer}`}
      testID={`group-person-${member.userId}`}
    >
      <View>
        <Avatar
          name={member.displayName}
          imageUrl={member.avatarUrl}
          size={FACE_SIZE}
          tint={faceColor(member.userId)}
          style={status === 'accepted' || status === 'maybe' ? undefined : styles.absent}
        />
        {badge ? (
          <View style={[styles.badge, isComing && styles.badgeComing]}>
            <Ionicons
              name={badge}
              size={17}
              color={isComing ? colors.onPrimary : colors.background}
            />
          </View>
        ) : null}
      </View>
      <View>
        <AppText weight="bold" align="center" numberOfLines={1}>
          {name}
        </AppText>
        <AppText color="secondary" align="center" style={styles.answer}>
          {answer}
        </AppText>
      </View>
    </View>
  );
};

export interface GroupPeopleProps {
  members: ReadonlyArray<OutingMember>;
  userId: string;
  isOrganizer: boolean;
  /** Invites friends, or changes the answer of the user. */
  onOpenDetails: () => void;
}

/** « Avec » of the ticket: everybody invited, with their answer. */
export const GroupPeople: React.FC<GroupPeopleProps> = ({
  members,
  userId,
  isOrganizer,
  onOpenDetails,
}) => {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <TileGrid
        tiles={members.map((member) => ({ id: member.userId, member }))}
        renderTile={({ id, member }) => <Person member={member} isMe={id === userId} />}
      />
      <Button
        title={isOrganizer ? 'Inviter des amis' : 'Changer ma réponse'}
        leftIcon={isOrganizer ? 'person-add-outline' : undefined}
        variant="outline"
        fullWidth
        onPress={onOpenDetails}
        testID="hub-row-who"
      />
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  absent: {
    opacity: 0.4,
  },
  answer: {
    fontSize: 13,
    lineHeight: 16,
  },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.textPrimary,
    borderColor: colors.background,
    borderRadius: 10,
    borderWidth: 3,
    bottom: -5,
    height: 32,
    justifyContent: 'center',
    position: 'absolute',
    right: -5,
    width: 32,
  },
  badgeComing: {
    backgroundColor: colors.primary,
  },
  container: {
    gap: spacing.lg,
  },
  person: {
    alignItems: 'center',
    borderRadius: radii.md,
    flex: 1,
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
}));
