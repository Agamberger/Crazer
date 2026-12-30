import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { AppText, Avatar } from '@/shared/components';
import { iconSizes, makeStyles, opacity, radii, spacing, useTheme } from '@/shared/theme';
import { TicketPerson } from '../../types/creation';
import { comingLabel } from '../../utils/guestAnswerUtils';
import { faceColor } from '../../utils/illustrationUtils';

const FACE_SIZE = 46;
const MAX_FACES = 4;

export interface GuestPeopleProps {
  people: ReadonlyArray<TicketPerson>;
  /** Everybody invited, with their answers. */
  onOpen: () => void;
}

/** Who already said yes, above the ticket of a guest. */
export const GuestPeople: React.FC<GuestPeopleProps> = ({ people, onOpen }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onOpen}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={`${comingLabel(people)}. Voir tous les invités`}
      testID="hub-row-who"
    >
      <View style={styles.faces}>
        {people.slice(0, MAX_FACES).map(({ id, name, avatarUrl }) => (
          <View key={id} style={styles.ring}>
            <Avatar name={name} imageUrl={avatarUrl} size={FACE_SIZE} tint={faceColor(id)} />
          </View>
        ))}
      </View>
      <AppText weight="bold" style={styles.label}>
        {comingLabel(people)}
      </AppText>
      <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.textSecondary} />
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.md,
    minHeight: 54,
  },
  faces: {
    flexDirection: 'row',
    paddingRight: 10,
  },
  label: {
    flexShrink: 1,
  },
  ring: {
    borderColor: colors.background,
    borderRadius: radii.full,
    borderWidth: 3,
    marginRight: -10,
  },
}));
