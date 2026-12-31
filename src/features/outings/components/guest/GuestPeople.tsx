import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, TouchableOpacity, ViewStyle } from 'react-native';
import { AppText } from '@/shared/components';
import { iconSizes, makeStyles, opacity, spacing, useTheme } from '@/shared/theme';
import { TicketPerson } from '../../types/creation';
import { comingLabel } from '../../utils/guestAnswerUtils';
import { FaceStack } from '../FaceStack';

const FACE_SIZE = 46;
const MAX_FACES = 4;

export interface GuestPeopleProps {
  people: ReadonlyArray<TicketPerson>;
  /** Everybody invited, with their answers. */
  onOpen: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Who already said yes, above the ticket of a guest. */
export const GuestPeople: React.FC<GuestPeopleProps> = ({ people, onOpen, style }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={onOpen}
      activeOpacity={opacity.pressed}
      accessibilityRole="button"
      accessibilityLabel={`${comingLabel(people)}. Voir tous les invités`}
      testID="hub-row-who"
    >
      <FaceStack people={people} size={FACE_SIZE} max={MAX_FACES} ringColor={colors.background} />
      <AppText weight="bold" style={styles.label}>
        {comingLabel(people)}
      </AppText>
      <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.textSecondary} />
    </TouchableOpacity>
  );
};

const useStyles = makeStyles(() => ({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 54,
  },
  label: {
    flexShrink: 1,
  },
}));
