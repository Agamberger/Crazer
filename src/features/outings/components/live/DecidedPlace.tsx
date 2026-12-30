import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { StoredPlaceRef } from '@/features/carte/components/PlaceNameLabel';
import { AppText } from '@/shared/components';
import { makeStyles, radii, spacing, useTheme } from '@/shared/theme';
import { PlaceLine } from '../thread/PlaceLine';

const CHECK_SIZE = 28;

export interface DecidedPlaceProps {
  title: string;
  place: StoredPlaceRef | null | undefined;
}

/** The place chosen for the whole group. */
export const DecidedPlace: React.FC<DecidedPlaceProps> = ({ title, place }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.card} testID="decided-place">
      <View style={styles.check}>
        <Ionicons name="checkmark" size={17} color={colors.onPrimary} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodySmall" color="secondary">
          Choisi pour tous
        </AppText>
        <AppText weight="bold">{title}</AppText>
        {place ? <PlaceLine title={title} place={place} /> : null}
      </View>
    </View>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  card: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderRadius: radii.xl,
    borderWidth: 2,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  check: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    height: CHECK_SIZE,
    justifyContent: 'center',
    width: CHECK_SIZE,
  },
  text: {
    flex: 1,
  },
}));
