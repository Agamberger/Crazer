import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { AppText, Button } from '@/shared/components';
import { makeStyles, opacity, radii, spacing } from '@/shared/theme';
import { AppNotification } from '../types';
import { formatAge, notificationMoment, splitActorName } from '../utils/notificationUtils';
import { NotificationFace } from './NotificationFace';

export interface NotificationRowProps {
  notification: AppNotification;
  isNew: boolean;
  now: Date;
  /** Leads to what it is about. */
  onPress: () => void;
  /** Friend request still waiting: accepts it from here. */
  onAccept?: () => void;
}

/** One notification: who did it, what changed and when. */
export const NotificationRow: React.FC<NotificationRowProps> = ({
  notification,
  isNew,
  now,
  onPress,
  onAccept,
}) => {
  const styles = useStyles();
  const { id, actor, body, createdAt, route, type } = notification;
  const { name, text } = splitActorName(notification);
  const moment = notificationMoment(notification);
  const age = formatAge(createdAt, now);

  return (
    <View style={[styles.row, isNew && styles.new]} testID={`notification-${id}`}>
      <TouchableOpacity
        style={styles.content}
        onPress={onPress}
        disabled={!route}
        activeOpacity={opacity.pressed}
        accessibilityRole={route ? 'button' : 'text'}
        accessibilityLabel={[isNew ? 'Nouveau.' : null, body, moment ? `${moment}.` : null, age]
          .filter(Boolean)
          .join(' ')}
        testID={`btn-notification-${id}`}
      >
        <NotificationFace actor={actor} type={type} isNew={isNew} />
        <View style={styles.texts}>
          <AppText>
            {name ? <AppText weight="bold">{name}</AppText> : null}
            {text}
          </AppText>
          {moment ? <AppText weight="bold">{moment}</AppText> : null}
          <AppText variant="bodySmall" color="secondary">
            {age}
          </AppText>
        </View>
      </TouchableOpacity>
      {onAccept ? (
        <Button
          title="Accepter"
          size="sm"
          onPress={onAccept}
          accessibilityLabel={`Accepter la demande de ${actor?.name ?? 'cette personne'}`}
          testID={`btn-accept-${id}`}
        />
      ) : null}
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  content: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.md,
  },
  new: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  row: {
    alignItems: 'center',
    borderColor: colors.transparent,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
}));
