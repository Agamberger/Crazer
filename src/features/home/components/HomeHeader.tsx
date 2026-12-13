import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Badge } from '@/shared/components';
import { makeStyles, radii, spacing, useTheme } from '@/shared/theme';

export interface HomeHeaderProps {
  /** « Jeudi 22 octobre ». */
  dateLabel: string;
  firstName: string;
  /** Invitations and friend requests waiting for an answer: shown on the bell. */
  notificationCount: number;
  onPressNotifications: () => void;
}

/** En-tête de l'accueil : la date, « Salut {prénom} » et la cloche avec son compteur. */
export const HomeHeader: React.FC<HomeHeaderProps> = ({
  dateLabel,
  firstName,
  notificationCount,
  onPressNotifications,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const label =
    notificationCount > 0 ? `Notifications, ${notificationCount} en attente` : 'Notifications';

  return (
    <View style={styles.container} testID="home-header">
      <View style={styles.texts}>
        <AppText variant="bodySmall" color="secondary" testID="home-date">
          {dateLabel}
        </AppText>
        <AppText variant="h1" accessibilityRole="header" numberOfLines={1}>
          {firstName ? `Salut ${firstName}` : 'Salut'}
        </AppText>
      </View>
      <TouchableOpacity
        style={styles.bell}
        onPress={onPressNotifications}
        accessibilityRole="button"
        accessibilityLabel={label}
        testID="home-notifications"
      >
        <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
        {notificationCount > 0 ? (
          <Badge
            label={notificationCount}
            tone="secondary"
            style={styles.badge}
            testID="home-notifications-count"
          />
        ) : null}
      </TouchableOpacity>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  badge: {
    position: 'absolute',
    right: -4,
    top: -4,
  },
  bell: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.full,
    borderWidth: 1,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: spacing.lg,
  },
  texts: {
    flex: 1,
    marginRight: spacing.md,
  },
}));
