import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { Avatar, AvatarBadge } from '@/shared/components';
import { iconSizes, makeStyles, useTheme } from '@/shared/theme';
import { faceColor } from '@/features/outings/utils/illustrationUtils';
import { AppNotification } from '../types';
import { notificationIcon } from '../utils/notificationUtils';

const FACE_SIZE = 48;

export interface NotificationFaceProps extends Pick<AppNotification, 'actor' | 'type'> {
  isNew: boolean;
}

/** Who did it, with a drawing of what they did; the drawing alone when nobody is known. */
export const NotificationFace: React.FC<NotificationFaceProps> = ({ actor, type, isNew }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const icon = notificationIcon(type);

  if (!actor) {
    return (
      <View style={styles.icon}>
        <Ionicons name={icon} size={iconSizes.md} color={colors.textPrimary} />
      </View>
    );
  }
  return (
    <View>
      <Avatar
        name={actor.name}
        imageUrl={actor.avatarUrl}
        size={FACE_SIZE}
        tint={faceColor(actor.id)}
      />
      <AvatarBadge icon={icon} isHighlighted={isNew} size="sm" />
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  icon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLight,
    borderRadius: FACE_SIZE / 2,
    height: FACE_SIZE,
    justifyContent: 'center',
    width: FACE_SIZE,
  },
}));
