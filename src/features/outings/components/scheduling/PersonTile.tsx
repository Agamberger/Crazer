import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { AppText, Avatar, IconName } from '@/shared/components';
import { makeStyles, spacing, useTheme } from '@/shared/theme';
import { PARTICIPANT_STATUS_CONFIG } from '@/shared/types';
import { getFirstName } from '@/shared/utils/nameUtils';
import { OutingMember } from '../../types/scheduling';
import { faceColor } from '../../utils/illustrationUtils';

const STATUS_BADGES: Partial<Record<OutingMember['status'], IconName>> = {
  accepted: 'checkmark',
  maybe: 'help',
  declined: 'close',
};

export interface PersonTileProps {
  member: OutingMember;
  isMe: boolean;
  /** Diameter of the face. */
  size: number;
  style?: StyleProp<ViewStyle>;
}

/** Someone invited, by their face, with their answer; faded while they are not coming. */
export const PersonTile: React.FC<PersonTileProps> = ({ member, isMe, size, style }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const { status, isOrganizer } = member;
  const name = isMe ? 'Toi' : getFirstName(member.displayName);
  const answer = isOrganizer ? 'Organise' : PARTICIPANT_STATUS_CONFIG[status].label;
  const badge = STATUS_BADGES[status];
  const isComing = status === 'accepted';
  return (
    <View
      style={[styles.person, style]}
      accessible
      accessibilityLabel={`${name} : ${answer}`}
      testID={`group-person-${member.userId}`}
    >
      <View>
        <Avatar
          name={member.displayName}
          imageUrl={member.avatarUrl}
          size={size}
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
  person: {
    alignItems: 'center',
    gap: spacing.sm,
  },
}));
