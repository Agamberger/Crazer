import React from 'react';
import { StyleProp, TouchableOpacity, View, ViewStyle } from 'react-native';
import { AppText, Avatar, IconName } from '@/shared/components';
import { makeStyles, opacity, spacing } from '@/shared/theme';
import { PARTICIPANT_STATUS_CONFIG } from '@/shared/types';
import { getFirstName } from '@/shared/utils/nameUtils';
import { OutingMember } from '../../types/scheduling';
import { faceColor } from '../../utils/illustrationUtils';
import { ReminderStatus } from '../../utils/reminderUtils';
import { PersonBadge } from './PersonBadge';

const STATUS_BADGES: Partial<Record<OutingMember['status'], IconName>> = {
  accepted: 'checkmark',
  maybe: 'help',
  declined: 'close',
};

const REMINDER_BADGES: Record<NonNullable<ReminderStatus>, IconName> = {
  ready: 'notifications-outline',
  sent: 'notifications',
};

export interface PersonTileProps {
  member: OutingMember;
  isMe: boolean;
  /** Diameter of the face. */
  size: number;
  /** Lets the user ask for their answer; without it the tile only shows them. */
  reminder?: { status: ReminderStatus; isSending: boolean; onSend: () => void };
  style?: StyleProp<ViewStyle>;
}

/** Someone invited, by their face, with their answer; faded while they are not coming. */
export const PersonTile: React.FC<PersonTileProps> = ({ member, isMe, size, reminder, style }) => {
  const styles = useStyles();
  const { status, isOrganizer } = member;
  const reminderStatus = reminder?.status ?? null;
  const isReminded = reminderStatus === 'sent';
  const name = isMe ? 'Toi' : getFirstName(member.displayName);
  const answer = isOrganizer ? 'Organise' : PARTICIPANT_STATUS_CONFIG[status].label;
  const text = isReminded ? 'Rappel envoyé' : answer;
  const badge = reminderStatus ? REMINDER_BADGES[reminderStatus] : STATUS_BADGES[status];
  const common = {
    style: [styles.person, style],
    accessible: true,
    testID: `group-person-${member.userId}`,
  };

  const content = (
    <>
      <View>
        <Avatar
          name={member.displayName}
          imageUrl={member.avatarUrl}
          size={size}
          tint={faceColor(member.userId)}
          style={status === 'accepted' || status === 'maybe' ? undefined : styles.absent}
        />
        {badge ? (
          <PersonBadge icon={badge} isHighlighted={status === 'accepted' || isReminded} />
        ) : null}
      </View>
      <View>
        <AppText weight="bold" align="center" numberOfLines={1}>
          {name}
        </AppText>
        <AppText color="secondary" align="center" style={styles.answer}>
          {text}
        </AppText>
      </View>
    </>
  );

  return reminder && reminderStatus === 'ready' ? (
    <TouchableOpacity
      {...common}
      onPress={reminder.onSend}
      disabled={reminder.isSending}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={`${name} : ${text}, relancer`}
    >
      {content}
    </TouchableOpacity>
  ) : (
    <View {...common} accessibilityLabel={`${name} : ${text}`}>
      {content}
    </View>
  );
};

const useStyles = makeStyles(() => ({
  absent: {
    opacity: 0.4,
  },
  answer: {
    fontSize: 13,
    lineHeight: 16,
  },
  person: {
    alignItems: 'center',
    gap: spacing.sm,
  },
}));
